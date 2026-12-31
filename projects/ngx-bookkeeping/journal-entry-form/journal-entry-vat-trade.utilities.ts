import { BookkeepingAmountUtilities } from '@service-soft/ngx-bookkeeping/api';
import { PostingRuleRevenueAccountModel, PostingRulesModel, VatCase, VatPaymentAccountsModel } from 'zibri-contract';

import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntryVatTrade } from './journal-entry-vat-trade.model';

/**
 * An account the posting rules name for something sold.
 */
type NamedSalesAccount = Omit<PostingRuleRevenueAccountModel, 'saleKind'> & {
    /**
     * What is sold on it only, where that has no VAT without being exempt, none for an account of anything.
     */
    saleKinds: string[]
};

const REVENUE_CATEGORY: string = 'S';

/**
 * What an entry buys and sells, and how much of it its VAT is of. Every amount is in minor units, those of the accounts are
 * the credits less the debits, by their ids.
 */
// the counterpart of VatTradeUtilities of zibri: a form can't ask the api with every key
export abstract class JournalEntryVatTradeUtilities {
    /**
     * Resolves the accounts posting rules name for something sold: those of the revenue, and of what customers pay less or
     * never of something with VAT.
     * @param rules - The posting rules, undefined for none.
     * @returns The accounts, each once for every rate it is named for.
     */
    static resolveNamedAccounts(rules: PostingRulesModel | undefined): NamedSalesAccount[] {
        const named: PostingRuleRevenueAccountModel[] = [
            ...rules?.revenueAccounts ?? [],
            ...[...rules?.paymentDifferenceAccounts ?? [], ...rules?.badDebtAccounts ?? []]
                .filter(({ rate }) => rate !== 0)
                .map(({ rate, accountId }) => ({ categoryCode: REVENUE_CATEGORY, rate, accountId }))
        ];
        // one account may hold the discounts and the debts of a rate, and what it is named for first counts
        return named
            .filter(({ accountId, categoryCode, rate }, index) => {
                const [first, ...others] = named.slice(0, index + 1).filter(other => other.accountId === accountId);
                return first?.categoryCode === categoryCode && [first, ...others].filter(other => other.rate === rate).length === 1;
            })
            .map(({ accountId, categoryCode, rate }) => {
                const kinds: string[] = named
                    .filter(other => other.accountId === accountId && other.categoryCode === categoryCode)
                    .flatMap(({ saleKind }) => saleKind ?? []);
                return { accountId, categoryCode, rate, saleKinds: [...new Set(kinds)].sort() };
            });
    }

    /**
     * Whether a record is of something sold, with VAT or without.
     * @param record - The record.
     * @returns Whether it is.
     */
    static isOfSale({ case: kind }: JournalEntryVatRecord): boolean {
        return kind === VatCase.TAXED || kind === VatCase.EXEMPT || kind === VatCase.UNCHARGED;
    }

    /**
     * Finds what an entry books on accounts of something bought that it pays or owes.
     * @param accounts - The accounts by which it is asked.
     * @param amounts - What it books on each account.
     * @param isSale - Whether it sells something, of whose price the customer can keep a fee, or give something else for it.
     * @returns What it buys, or undefined for nothing.
     */
    static findPurchase(
        { questions, paidFromAccountIds, costAccountIds }: VatPaymentAccountsModel,
        amounts: Map<string, number>,
        isSale: boolean
    ): JournalEntryVatTrade | undefined {
        const isPaid: boolean = isSale || paidFromAccountIds.some(id => this.amountOf(id, amounts) > 0);
        const purchaseIds: string[] = questions.flatMap(question => question.isOfSales ? [] : question.accountIds);
        // an asset that is sold leaves the books with its depreciation, which buys nothing
        const acquired: number = Math.max(0, -this.sumOf(purchaseIds.filter(id => !costAccountIds.includes(id)), amounts));
        const costIds: string[] = purchaseIds.filter(id => costAccountIds.includes(id) && this.amountOf(id, amounts) < 0);
        const accountIds: string[] = purchaseIds
            .filter(id => costIds.includes(id) || (acquired > 0 && !costAccountIds.includes(id) && this.amountOf(id, amounts) < 0));
        return isPaid && accountIds.length > 0 ? { accountIds, amount: acquired - this.sumOf(costIds, amounts) } : undefined;
    }

    /**
     * Finds what an entry books on accounts of something sold that the posting rules name for no VAT rate. An entry that only
     * moves revenue, or writes something up, sells nothing.
     * @param accounts - The accounts by which it is asked.
     * @param rules - The posting rules, undefined for none.
     * @param amounts - What it books on each account.
     * @returns What it sells, or undefined for nothing.
     */
    static findSale(
        { questions, paidFromAccountIds, costAccountIds }: VatPaymentAccountsModel,
        rules: PostingRulesModel | undefined,
        amounts: Map<string, number>
    ): JournalEntryVatTrade | undefined {
        const named: Set<string> = this.resolveNamedIds(rules);
        const sold: Set<string> = new Set([...named, ...this.resolveSalesIds(questions)]);
        const accountIds: string[] = [...sold].filter(id => !named.has(id) && this.amountOf(id, amounts) !== 0);
        const amount: number = this.sumOf(accountIds, amounts);
        // a discount may be booked with its sale. Revenue that only moves between accounts adds up to nothing
        const total: number = this.sumOf([...sold], amounts);
        // the staff and customers get something for nothing as well, which is booked against a cost
        const isTraded: boolean = [...amounts].some(([id, booked]) => {
            return !sold.has(id)
                && Math.sign(booked) === -Math.sign(total)
                && (paidFromAccountIds.includes(id) || (total > 0 && costAccountIds.includes(id)));
        });
        return amount !== 0 && total !== 0 && isTraded ? { accountIds, amount } : undefined;
    }

    /**
     * Resolves how much of something sold the VAT of an entry says nothing about.
     * @param sale - What it sells.
     * @param records - What it means for the VAT.
     * @param rules - The posting rules, undefined for none.
     * @param amounts - What it books on each account.
     * @param fractionDigits - The decimals of its currency.
     * @returns The amount, 0 for nothing.
     */
    static resolveOpenSale(
        sale: JournalEntryVatTrade,
        records: JournalEntryVatRecord[],
        rules: PostingRulesModel | undefined,
        amounts: Map<string, number>,
        fractionDigits: number
    ): number {
        const said: number = this.resolveSales(records, fractionDigits).reduce((sum, net) => sum + net, 0);
        return this.withoutRounding(sale.amount - said + this.sumOf([...this.resolveNamedIds(rules)], amounts), records);
    }

    /**
     * Resolves how much of something bought the VAT of an entry says nothing about.
     * @param purchase - What it buys.
     * @param records - What it means for the VAT.
     * @param soldIds - The ids of the accounts of something sold.
     * @param amounts - What it books on each account.
     * @param fractionDigits - The decimals of its currency.
     * @returns The amount, 0 for nothing.
     */
    static resolveOpenPurchase(
        purchase: JournalEntryVatTrade,
        records: JournalEntryVatRecord[],
        soldIds: string[],
        amounts: Map<string, number>,
        fractionDigits: number
    ): number {
        const said: number = records.reduce((sum, record) => sum + this.resolveBought(record, fractionDigits), 0);
        // what a customer pays less may be booked as a cost as well
        const takenBack: number = this.resolveSales(records, fractionDigits).reduce((sum, net) => sum + Math.min(net, 0), 0);
        const reduced: number = Math.max(0, Math.min(0, this.sumOf(soldIds, amounts)) - takenBack);
        return Math.max(0, this.withoutRounding(purchase.amount - said - reduced, records));
    }

    /**
     * Resolves the ids of the accounts of something sold, whether the posting rules name them or not.
     * @param accounts - The accounts by which an entry is asked.
     * @param rules - The posting rules, undefined for none.
     * @returns The ids.
     */
    static resolveSoldIds({ questions }: VatPaymentAccountsModel, rules: PostingRulesModel | undefined): string[] {
        return [...new Set([...this.resolveNamedIds(rules), ...this.resolveSalesIds(questions)])];
    }

    /**
     * Whether a record says too little to know what it is of, like one the user has yet to fill in.
     * @param record - The record.
     * @returns Whether it does.
     */
    static isUnfinished({ case: kind, net, tax }: JournalEntryVatRecord): boolean {
        return kind == undefined || (net == undefined && tax == undefined && kind !== VatCase.NO_EFFECT);
    }

    // the amounts before tax and the VAT that isn't deducted, which is a cost as well
    private static resolveBought({ case: kind, rate, net = 0, tax = 0 }: JournalEntryVatRecord, fractionDigits: number): number {
        // what is taken back lowers costs instead, and import VAT has no amount before tax
        if (rate == undefined || net < 0) {
            return 0;
        }
        const [minorNet = 0, minorTax = 0]: number[] = [net, tax].map(amount => BookkeepingAmountUtilities.resolveMinorUnits(amount, fractionDigits));
        switch (kind) {
            case VatCase.INPUT_TAX: {
                return minorNet + Math.max(0, Math.round(minorNet * rate / 100) - minorTax);
            }
            // the VAT the company owes itself is in a record of its own, beside the one of what it deducts of that
            case 'BUYER_VAT': {
                return minorNet + minorTax;
            }
            case 'BUYER_INPUT_TAX': {
                return -minorTax;
            }
            default: {
                return 0;
            }
        }
    }

    private static resolveSales(records: JournalEntryVatRecord[], fractionDigits: number): number[] {
        return records
            .filter(record => this.isOfSale(record))
            .map(({ net = 0 }) => BookkeepingAmountUtilities.resolveMinorUnits(net, fractionDigits));
    }

    // the amounts of the records may each be rounded
    private static withoutRounding(amount: number, records: JournalEntryVatRecord[]): number {
        return Math.abs(amount) <= records.length ? 0 : amount;
    }

    private static resolveNamedIds(rules: PostingRulesModel | undefined): Set<string> {
        return new Set(this.resolveNamedAccounts(rules).map(({ accountId }) => accountId));
    }

    private static resolveSalesIds(questions: VatPaymentAccountsModel['questions']): string[] {
        return questions.flatMap(({ isOfSales, accountIds }) => isOfSales ? accountIds : []);
    }

    private static sumOf(ids: string[], amounts: Map<string, number>): number {
        return ids.reduce((sum, id) => sum + this.amountOf(id, amounts), 0);
    }

    private static amountOf(id: string, amounts: Map<string, number>): number {
        return amounts.get(id) ?? 0;
    }
}
