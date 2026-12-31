import { BookkeepingAmountUtilities } from '@service-soft/ngx-bookkeeping/api';
import { ExpenseItemModel, ExpenseModel, ExpenseTaxTotalModel } from 'zibri-contract';

import { type ExpenseItem } from './expense-item.model';
import { type ExpenseTaxTotal } from './expense-tax-total.model';
import { ExpenseTaxTotalUtilities } from './expense-tax-total.utilities';
import { ExpenseVatReasonUtilities } from './expense-vat-reason.utilities';
import { type Expense } from './expense.entity';

/**
 * The items of an expense and what they add up to for each VAT rate.
 */
type ExpenseAmounts = Pick<Partial<Expense>, 'items' | 'totals' | 'taxDiffers' | 'accountsDiffer'>;

/**
 * The amounts of an expense with what they are for the VAT.
 */
type ExpenseValues = Required<ExpenseAmounts> & Pick<Expense, 'vatReason'>;

/**
 * What changes with the items of an expense.
 */
type ExpenseItemsChange = Required<Pick<ExpenseAmounts, 'items' | 'totals'>> & Pick<Expense, 'vatReason'>;

/**
 * The amounts before tax of the items of a VAT rate, in minor units, and what they add up to.
 */
type RateAmounts = {
    /**
     * The amount before tax of each item that has one.
     */
    nets: Map<ExpenseItem, number>,
    /**
     * What they add up to.
     */
    total: ExpenseTaxTotal
};

/**
 * Works out the amounts of the items of an Expense, and what they add up to, in the minor units of its currency. The VAT
 * of a rate is the one an invoice states, of the sum of its nets. That of items typed by their gross is the one a receipt
 * states, contained in the sum of them, which stays what was paid.
 */
export abstract class ExpenseItemUtilities {
    /**
     * Resolves the amounts of the items, what they are for the VAT and the totals after the user changed one of them, or the VAT
     * the document states.
     * @param expense - The values of the form.
     * @returns The items and the totals, with the reason of the expense where it changes.
     */
    static resolveChange(expense: Partial<Expense>): ExpenseItemsChange {
        const fractionDigits: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(expense.currency);
        const items: ExpenseItem[] = (expense.items ?? []).map(item => ({ ...item, isByGross: this.isByGross(item) }));
        const rates: RateAmounts[] = [...new Set(items.flatMap(({ rate }) => rate ?? []))].map(rate => {
            const stated: number | undefined = expense.taxDiffers === true
                ? expense.totals?.find(total => total.rate === rate)?.tax
                : undefined;
            return this.resolveRate(items, rate, stated, fractionDigits);
        });
        const nets: Map<ExpenseItem, number> = new Map(rates.flatMap(rate => [...rate.nets]));
        return {
            ...ExpenseVatReasonUtilities.resolveReasons(
                items.map(item => this.resolveItem(item, nets.get(item), fractionDigits)),
                expense.vatReason
            ),
            totals: rates.map(({ total }) => total)
        };
    }

    /**
     * Resolves what changes once the user says whether the items are posted on different accounts: all of them are on the
     * one of the expense again when they aren't.
     * @param expense - The values of the form.
     * @returns The values that change.
     */
    static resolveAccountsChange({ accountsDiffer, items }: Partial<Expense>): Partial<Expense> {
        return accountsDiffer === true || items == undefined
            ? {}
            : { items: items.map(item => ({ ...item, accountId: undefined })) };
    }

    /**
     * Resolves the ids of the accounts an expense is posted on.
     * @param expense - The values of the form.
     * @returns The ids, each once.
     */
    static resolveAccountIds({ accountId, items }: Partial<Expense>): string[] {
        const ids: (string | undefined)[] = items?.length ? items.map(item => item.accountId ?? accountId) : [accountId];
        return [...new Set(ids.filter(id => id != undefined))];
    }

    /**
     * Resolves the amounts of an expense the api answers, or proposes for an e-invoice, as the form shows them. One that
     * states no items has one for each VAT rate. An item is typed by its gross where only that explains its VAT, and VAT
     * neither explains is what the document states.
     * @param model - The expense, or the proposal.
     * @returns The items, the totals, what the first that says it is for the VAT, and whether the VAT and the accounts differ.
     */
    static resolveValues(
        model: Pick<ExpenseModel, 'totals' | 'currency'> & Partial<Pick<ExpenseModel, 'items' | 'accountId'>>
    ): ExpenseValues {
        const fractionDigits: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(model.currency);
        const stated: ExpenseItemModel[] = model.items ?? model.totals;
        const items: Map<ExpenseItemModel, ExpenseItem> = new Map();
        const totals: ExpenseTaxTotal[] = [];
        const vatReason: Expense['vatReason'] = ExpenseVatReasonUtilities.findReason(stated);
        for (const total of this.mergeRates(model.totals, fractionDigits)) {
            const own: ExpenseItemModel[] = stated.filter(({ rate }) => rate === total.rate);
            const ways: ((item: ExpenseItemModel) => boolean)[] = [
                () => false,
                item => !this.isTaxOfNet(item, fractionDigits),
                () => true
            ];
            const way: ((item: ExpenseItemModel) => boolean) | undefined = ways
                .find(isByGross => this.isExplained(own, total, isByGross, fractionDigits));
            for (const item of own) {
                items.set(item, {
                    ...this.fromModel(item, way?.(item) === true, model.accountId),
                    ...ExpenseVatReasonUtilities.fromModel(item)
                });
            }
            totals.push({ rate: total.rate, net: Number(total.net), ...way == undefined ? { tax: Number(total.tax) } : {} });
        }
        const taxDiffers: boolean = totals.some(({ tax }) => tax != undefined);
        return {
            ...this.resolveChange({
                items: stated.flatMap(item => items.get(item) ?? []),
                totals,
                taxDiffers,
                currency: model.currency,
                vatReason
            }),
            vatReason,
            taxDiffers,
            accountsDiffer: [...items.values()].some(({ accountId }) => accountId != undefined)
        };
    }

    /**
     * Resolves an item as the api takes it, with decimal strings.
     * @param item - The item, complete, as the form only submits it.
     * @param fractionDigits - The decimals of the currency.
     * @returns The item for the api.
     */
    static toModel(item: ExpenseItem, fractionDigits: number): ExpenseItemModel {
        const rate: number = item.rate ?? 0;
        const net: number = BookkeepingAmountUtilities.resolveMinorUnits(item.net ?? 0, fractionDigits);
        const taxOfNet: number = ExpenseTaxTotalUtilities.calculateTax(net, rate);
        const tax: number = BookkeepingAmountUtilities.resolveMinorUnits(item.tax ?? 0, fractionDigits);
        const description: string = item.description?.trim() ?? '';
        return {
            // eslint-disable-next-line unicorn/no-null -- the api takes null for an item without a description
            description: description === '' ? null : description,
            rate,
            net: BookkeepingAmountUtilities.resolveDecimal(net, fractionDigits),
            // the api takes a cent off for one typed by its gross. What the document states otherwise is the VAT of its total
            tax: BookkeepingAmountUtilities.resolveDecimal(Math.min(Math.max(tax, taxOfNet - 1), taxOfNet + 1), fractionDigits),
            // eslint-disable-next-line unicorn/no-null -- the api takes null for the account of the expense
            accountId: item.accountId ?? null,
            ...ExpenseVatReasonUtilities.toModel(item)
        };
    }

    // the api states the amounts of a rate once for each reason, which are one rate in the form
    private static mergeRates(totals: ExpenseTaxTotalModel[], fractionDigits: number): ExpenseTaxTotalModel[] {
        return [...new Set(totals.map(({ rate }) => rate))].map(rate => {
            const [first, ...others]: ExpenseTaxTotalModel[] = totals.filter(total => total.rate === rate);
            const own: ExpenseTaxTotalModel[] = first == undefined ? others : [first, ...others];
            return first != undefined && !others.length ? first : {
                rate,
                net: BookkeepingAmountUtilities.resolveSum(own.map(({ net }) => net), fractionDigits),
                tax: BookkeepingAmountUtilities.resolveSum(own.map(({ tax }) => tax), fractionDigits)
            };
        });
    }

    // the one the user typed last: the gross that isn't the one worked out, or the net.
    private static isByGross({ net, gross, known, isByGross }: ExpenseItem): boolean | undefined {
        if (net !== known?.net) {
            return false;
        }
        return gross === known?.gross ? isByGross : true;
    }

    private static resolveRate(items: ExpenseItem[], rate: number, stated: number | undefined, fractionDigits: number): RateAmounts {
        const nets: Map<ExpenseItem, number> = new Map();
        let netOfNets: number = 0;
        let gross: number = 0;
        let largest: ExpenseItem | undefined;
        for (const item of items.filter(candidate => candidate.rate === rate)) {
            if (item.isByGross === true && item.gross != undefined) {
                const amount: number = BookkeepingAmountUtilities.resolveMinorUnits(item.gross, fractionDigits);
                // each is what it adds to the net of all of them, so that no cent is left over
                nets.set(item, ExpenseTaxTotalUtilities.calculateNet(gross + amount, rate) - ExpenseTaxTotalUtilities.calculateNet(gross, rate));
                gross += amount;
                largest = Math.abs(item.gross) > Math.abs(largest?.gross ?? 0) ? item : largest;
            }
            else if (item.isByGross !== true && item.net != undefined) {
                const amount: number = BookkeepingAmountUtilities.resolveMinorUnits(item.net, fractionDigits);
                nets.set(item, amount);
                netOfNets += amount;
            }
        }
        const calculated: number = ExpenseTaxTotalUtilities.calculateTax(netOfNets, rate)
            + gross - ExpenseTaxTotalUtilities.calculateNet(gross, rate);
        if (stated != undefined && largest != undefined) {
            // what was paid stays, so VAT the document states otherwise changes the net
            const difference: number = BookkeepingAmountUtilities.resolveMinorUnits(stated, fractionDigits) - calculated;
            nets.set(largest, (nets.get(largest) ?? 0) - difference);
        }
        return {
            nets,
            total: {
                rate,
                net: this.toAmount([...nets.values()].reduce((sum, net) => sum + net, 0), fractionDigits),
                calculatedTax: this.toAmount(calculated, fractionDigits),
                ...stated == undefined ? {} : { tax: stated }
            }
        };
    }

    // an amount typed stays as it is, also while the others can't be worked out yet
    private static resolveItem(item: ExpenseItem, net: number | undefined, fractionDigits: number): ExpenseItem {
        const isByGross: boolean = item.isByGross === true;
        if (net == undefined || item.rate == undefined) {
            const typed: ExpenseItem['known'] = isByGross ? { net: undefined, gross: item.gross } : { net: item.net, gross: undefined };
            return { ...item, ...typed, tax: undefined, known: typed };
        }
        const gross: number = isByGross && item.gross != undefined
            ? BookkeepingAmountUtilities.resolveMinorUnits(item.gross, fractionDigits)
            : net + ExpenseTaxTotalUtilities.calculateTax(net, item.rate);
        const amounts: ExpenseItem['known'] = isByGross
            ? { net: this.toAmount(net, fractionDigits), gross: item.gross }
            : { net: item.net, gross: this.toAmount(gross, fractionDigits) };
        return { ...item, ...amounts, tax: this.toAmount(gross - net, fractionDigits), known: amounts };
    }

    private static toAmount(minorUnits: number, fractionDigits: number): number {
        return minorUnits / (10 ** fractionDigits);
    }

    private static isTaxOfNet({ rate, net, tax }: ExpenseItemModel, fractionDigits: number): boolean {
        const [netUnits, taxUnits]: [number, number] = [this.toMinorUnits(net, fractionDigits), this.toMinorUnits(tax, fractionDigits)];
        return ExpenseTaxTotalUtilities.calculateTax(netUnits, rate) === taxUnits;
    }

    // whether the items typed this way are the ones there are, with the VAT of their total
    private static isExplained(
        items: ExpenseItemModel[],
        total: ExpenseTaxTotalModel,
        isByGross: (item: ExpenseItemModel) => boolean,
        fractionDigits: number
    ): boolean {
        const typed: ExpenseItem[] = items.map(item => ({ ...this.fromModel(item, isByGross(item), undefined), isByGross: isByGross(item) }));
        const amounts: RateAmounts = this.resolveRate(typed, total.rate, undefined, fractionDigits);
        return amounts.total.calculatedTax === Number(total.tax)
            && typed.every((item, index) => amounts.nets.get(item) === this.toMinorUnits(items[index]?.net ?? '', fractionDigits));
    }

    private static fromModel(item: ExpenseItemModel, isByGross: boolean, accountId: string | undefined): ExpenseItem {
        return {
            ...item.description == undefined ? {} : { description: item.description },
            rate: item.rate,
            ...isByGross
                ? { gross: Number((Number(item.net) + Number(item.tax)).toFixed(4)) }
                : { net: Number(item.net) },
            ...item.accountId == undefined || item.accountId === accountId ? {} : { accountId: item.accountId }
        };
    }

    private static toMinorUnits(amount: string, fractionDigits: number): number {
        return BookkeepingAmountUtilities.resolveMinorUnits(Number(amount), fractionDigits);
    }
}