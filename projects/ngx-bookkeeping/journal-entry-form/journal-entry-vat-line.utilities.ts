import { BookkeepingAmountUtilities } from '@service-soft/ngx-bookkeeping/api';
import { PostingRuleRevenueAccountModel, PostingRulesModel, VatCase, VatMethod, VatPurchaseAccountDetailsModel, VatPurchaseAccountKindModel } from 'zibri-contract';

import { JournalEntryLine } from './journal-entry-line.model';
import { JournalEntryVatAccountRole } from './journal-entry-vat-account-role.model';
import { JournalEntryVatFix } from './journal-entry-vat-fix.model';
import { JournalEntryVatLineContext } from './journal-entry-vat-line-context.model';
import { JournalEntryVatObstacle, JournalEntryVatReading } from './journal-entry-vat-reading.model';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntryVatTradeUtilities } from './journal-entry-vat-trade.utilities';

/**
 * What the posting rules say about an account an amount before tax is booked on.
 */
type NetAccountRole = {
    /**
     * The rate in percent.
     */
    rate: number,
    /**
     * Whether it holds what customers will not pay.
     */
    writtenOff: boolean
};

/**
 * An amount before tax the VAT of an account is of, in minor units.
 */
type FoundNet = {
    /**
     * The rate in percent.
     */
    rate: number,
    /**
     * The amount, below zero for one on the debit side.
     */
    net: number,
    /**
     * Whether it is of what a customer will not pay, undefined where no account says so.
     */
    writtenOff: boolean | undefined
};

/**
 * The lines of an entry, read by the posting rules. Every amount is the credits less the debits, in minor units.
 */
type ReadLines = {
    /**
     * The posting rules.
     */
    rules: PostingRulesModel,
    /**
     * What each VAT account holds, by its id.
     */
    roles: Map<string, JournalEntryVatAccountRole[]>,
    /**
     * What the rules say about the accounts of amounts before tax, by their ids.
     */
    nets: Map<string, NetAccountRole[]>,
    /**
     * The amounts on the accounts of VAT a document bills, by their ids.
     */
    taxes: Map<string, number>,
    /**
     * The amounts on the accounts of VAT the company owes itself, of its input tax and of import VAT, by their ids.
     */
    purchases: Map<string, number>,
    /**
     * The amounts on every other account, by their ids.
     */
    others: Map<string, number>,
    /**
     * Whether a customer has yet to pay what the entry sells, whose VAT waits by payments.
     */
    isWaiting: boolean
};

/**
 * The amount before tax VAT the company owes itself is of, in minor units.
 */
type FoundPurchaseNet = Pick<FoundNet, 'rate' | 'net'>;

const REVENUE_CATEGORY: string = 'S';

// something sold without VAT that isn't exempt, which its kind says more of
const UNCHARGED_CATEGORIES: ReadonlySet<string> = new Set(['AE', 'K', 'G', 'O']);

/**
 * Reads what the lines of an entry say about its VAT, as the api works it out for an entry that says nothing itself.
 */
// the counterpart of VatLineUtilities of zibri, with the same cases in both specs: a form can't ask the api with every key
export abstract class JournalEntryVatLineUtilities {
    /**
     * Resolves what the lines of an entry say about its VAT.
     * @param lines - The lines.
     * @param context - What they are read by.
     * @returns The reading.
     */
    static resolveReading(lines: JournalEntryLine[], context: JournalEntryVatLineContext): JournalEntryVatReading {
        const reading: JournalEntryVatReading = this.resolveMinorReading(this.readLines(lines, context), context);
        const toAmount: (minorUnits: number) => number = minorUnits => minorUnits / (10 ** context.fractionDigits);
        const { obstacle } = reading;
        return {
            ...reading,
            records: reading.records.map(record => ({
                ...record,
                ...record.net == undefined ? {} : { net: toAmount(record.net) },
                ...record.tax == undefined ? {} : { tax: toAmount(record.tax) }
            })),
            ...obstacle?.kind === 'OTHER_AMOUNT'
                ? { obstacle: { ...obstacle, tax: toAmount(obstacle.tax), expected: toAmount(obstacle.expected) } }
                : {}
        };
    }

    /**
     * Resolves how the lines of an entry change so that they say what its VAT is for: the VAT is split off revenue booked
     * with it, added to revenue booked without it, or moved to the account it belongs on.
     * @param lines - The lines.
     * @param obstacle - What keeps them from saying it.
     * @param context - What they are read by.
     * @returns The change, or undefined where nothing certain does.
     */
    static resolveFix(
        lines: JournalEntryLine[],
        obstacle: JournalEntryVatObstacle,
        context: JournalEntryVatLineContext
    ): JournalEntryVatFix | undefined {
        if (obstacle.kind === 'STILL_WAITS' || obstacle.kind === 'IS_OWED') {
            const { accountId, bookedOn } = obstacle;
            return { kind: 'MOVE', lines: lines.map(line => line.accountId === bookedOn ? { ...line, accountId } : line) };
        }
        if (obstacle.kind !== 'REVENUE_WITHOUT_VAT') {
            return undefined;
        }
        const { rates: [rate = 0, ...otherRates], accountIds: [accountId = '', ...otherIds] } = obstacle;
        const { rules, fractionDigits } = context;
        const { isWaiting }: ReadLines = this.readLines(lines, context);
        const isOfRate: (rule: { rate: number }) => boolean = rule => rule.rate === rate;
        const taxAccountId: string | undefined
            = ((isWaiting ? rules.outputTaxNotDueAccounts?.find(rule => isOfRate(rule)) : undefined) ?? rules.outputTaxAccounts.find(rule => isOfRate(rule)))?.accountId;
        const amountOf: (line: JournalEntryLine) => number = ({ debit, credit }) => BookkeepingAmountUtilities.resolveMinorUnits(credit ?? 0, fractionDigits)
            - BookkeepingAmountUtilities.resolveMinorUnits(debit ?? 0, fractionDigits);
        const revenue: number = lines
            .filter(line => line.accountId != undefined && obstacle.accountIds.includes(line.accountId))
            .reduce((sum, line) => sum + amountOf(line), 0);
        const difference: number = lines.reduce((sum, line) => sum + amountOf(line), 0);
        const added: number = Math.round(revenue * rate / 100);
        // balanced lines hold the VAT in the revenue, and those only short of it hold the revenue before it
        const isShort: boolean = difference === -added;
        // the lines don't say which of two accounts holds the VAT, nor of which of two rates it is
        const isUncertain: boolean = otherRates.length > 0 || (!isShort && otherIds.length > 0);
        if (taxAccountId == undefined || isUncertain || (difference !== 0 && !isShort)) {
            return undefined;
        }
        const split: number = revenue - Math.round(revenue * 100 / (100 + rate));
        const tax: number = isShort ? added : split;
        const toLine: (id: string, amount: number) => JournalEntryLine = (id, amount) => amount < 0
            ? { accountId: id, debit: -amount / (10 ** fractionDigits) }
            : { accountId: id, credit: amount / (10 ** fractionDigits) };
        const others: JournalEntryLine[] = lines.filter(line => line.accountId != undefined || amountOf(line) !== 0);
        return isShort
            ? { kind: 'ADD', lines: [...others, toLine(taxAccountId, tax)] }
            : {
                kind: 'SPLIT',
                lines: [
                    ...others.flatMap((line, index) => {
                        const isFirst: boolean = index === others.findIndex(other => other.accountId === accountId);
                        return line.accountId === accountId ? isFirst ? [toLine(accountId, revenue - tax)] : [] : [line];
                    }),
                    toLine(taxAccountId, tax)
                ]
            };
    }

    /**
     * Resolves what each VAT account of posting rules holds.
     * @param rules - The posting rules.
     * @param purchaseAccounts - The accounts of VAT the company owes itself, of its input tax and of import VAT.
     * @returns The roles, by the id of the account.
     */
    static resolveRoles(rules: PostingRulesModel, purchaseAccounts: VatPurchaseAccountDetailsModel[]): Map<string, JournalEntryVatAccountRole[]> {
        const roles: Map<string, JournalEntryVatAccountRole[]> = new Map();
        const add: (accounts: PostingRulesModel['outputTaxNotDueAccounts'], role: Omit<JournalEntryVatAccountRole, 'rate'>) => void = (accounts, role) => {
            for (const { accountId, rate } of accounts ?? []) {
                roles.set(accountId, [...roles.get(accountId) ?? [], { ...role, rate }]);
            }
        };
        add(rules.outputTaxAccounts, { case: VatCase.TAXED, due: true });
        add(rules.outputTaxNotDueAccounts, { case: VatCase.TAXED, due: false });
        add(rules.inputTaxAccounts, { case: VatCase.INPUT_TAX, due: true });
        add(rules.inputTaxNotDueAccounts, { case: VatCase.INPUT_TAX, due: false });
        for (const { accountId, case: held, rate, kinds } of purchaseAccounts) {
            const kind: JournalEntryVatAccountRole['case'] = held === VatCase.TAXED ? VatCase.TAXED : VatCase.INPUT_TAX;
            roles.set(accountId, [...roles.get(accountId) ?? [], { case: kind, rate: rate ?? undefined, due: true, kinds }]);
        }
        return roles;
    }

    private static resolveMinorReading(read: ReadLines, { isPaymentTaxed, purchaseKind }: JournalEntryVatLineContext): JournalEntryVatReading {
        const { rules, taxes, purchases, others } = read;
        const settlement: Set<string> = this.resolveSettlement(rules);
        const isMoving: boolean = [...others.keys()].every(id => settlement.has(id)) && !this.isPurchaseOnly(read);
        if (taxes.size + purchases.size > 0 && isMoving) {
            const records: JournalEntryVatRecord[] = [...taxes, ...purchases].map(([accountId, amount]) => ({
                case: VatCase.TRANSFER,
                tax: this.isInputTax(accountId, read) ? -amount : amount,
                accountId
            }));
            // one that takes VAT off what waits says that it is owed instead, which moves it into a return
            const isMoved: boolean = [...taxes.keys()].some(id => read.roles.get(id)?.some(role => !role.due));
            if (isMoved) {
                const open: JournalEntryVatRecord[] = records.map(({ tax, accountId }) => ({ tax, accountId, due: 'ENTRY' }));
                return { records: open, obstacle: { kind: 'UNCLEAR' }, isReasonOpen: false, purchaseKinds: [] };
            }
            // VAT the company owes itself is owed and deducted in one entry, which looks like VAT moved between accounts
            return { records, ...purchases.size > 0 ? { obstacle: { kind: 'UNCLEAR' } } : {}, isReasonOpen: false, purchaseKinds: [] };
        }
        const found: Map<string, FoundNet | undefined> = new Map([...taxes.keys()].map(id => [id, this.findOnlyNet(id, read)]));
        const taxed: JournalEntryVatRecord[] = [...taxes].map(([accountId, amount]) => {
            return this.resolveTaxed(accountId, amount, found.get(accountId), read);
        });
        const nets: Map<string, FoundPurchaseNet | undefined> = new Map([...purchases.keys()].map(id => [id, this.findPurchaseNet(id, read)]));
        const bought: JournalEntryVatRecord[] = [...purchases].map(([accountId, amount]) => {
            return this.resolvePurchase(accountId, amount, nets.get(accountId), purchaseKind, read);
        });
        const records: JournalEntryVatRecord[] = [...taxed, ...bought, ...this.resolveUntaxed(read)];
        const isUnread: boolean = bought.some(({ rate, accountId }) => rate != undefined && nets.get(accountId ?? '') == undefined);
        const obstacle: JournalEntryVatObstacle | undefined = this.findObstacle(records, read, isPaymentTaxed)
            ?? (isUnread ? { kind: 'UNCLEAR' } : undefined);
        return {
            records,
            ...obstacle == undefined ? {} : { obstacle },
            isReasonOpen: obstacle == undefined && [...found.values()].some(net => net != undefined && net.writtenOff == undefined),
            purchaseKinds: obstacle == undefined ? this.resolveOpenKinds(read) : []
        };
    }

    // what may have been bought, where an account holds the VAT of several, which its lines don't tell apart
    private static resolveOpenKinds({ purchases, roles }: ReadLines): VatPurchaseAccountKindModel[] {
        const kinds: VatPurchaseAccountKindModel[][] = [...purchases.keys()].map(id => this.resolveKindsOf(roles.get(id)));
        return [...new Map(kinds.filter(({ length }) => length > 1).flat().map(kind => [kind.name, kind])).values()];
    }

    private static resolveKindsOf(roles: JournalEntryVatAccountRole[] | undefined): VatPurchaseAccountKindModel[] {
        return [...new Map(roles?.flatMap(role => role.kinds ?? []).map(kind => [kind.name, kind])).values()];
    }

    // import VAT customs charge is paid from the bank with nothing beside it, and VAT owed and deducted alone moves nowhere
    private static isPurchaseOnly({ rules, roles, taxes, purchases, others }: ReadLines): boolean {
        const bank: Set<string> = new Set(rules.bankAccounts.map(({ accountId }) => accountId));
        return taxes.size === 0
            && purchases.size > 0
            && (others.size === 0 || (
                [...others.keys()].every(id => bank.has(id))
                && [...purchases.keys()].every(id => roles.get(id)?.every(({ rate }) => rate == undefined))
            ));
    }

    private static resolvePurchase(
        accountId: string,
        amount: number,
        found: FoundPurchaseNet | undefined,
        purchaseKind: string | undefined,
        read: ReadLines
    ): JournalEntryVatRecord {
        const isInputTax: boolean = this.isInputTax(accountId, read);
        const tax: number = isInputTax ? -amount : amount;
        const kinds: VatPurchaseAccountKindModel[] = this.resolveKindsOf(read.roles.get(accountId));
        const [first, second] = kinds;
        const kind: VatPurchaseAccountKindModel | undefined = second == undefined ? first : kinds.find(({ name }) => name === purchaseKind);
        const rate: number | undefined = found?.rate ?? this.resolveRates(accountId, read)[0];
        return {
            case: isInputTax ? 'BUYER_INPUT_TAX' : 'BUYER_VAT',
            ...kind == undefined ? {} : { kind: kind.name },
            // the rate gives an amount to check where no line has it, a cent off at most
            ...rate == undefined ? {} : { rate, net: found?.net ?? Math.round(tax * 100 / rate) },
            tax,
            accountId,
            due: 'ENTRY'
        };
    }

    // what was bought is a cost, on the debit side like the input tax, while the VAT owed on it is on the credit side
    private static findPurchaseNet(accountId: string, read: ReadLines): FoundPurchaseNet | undefined {
        const { purchases } = read;
        const amount: number = purchases.get(accountId) ?? 0;
        const isInputTax: boolean = this.isInputTax(accountId, read);
        const tax: number = isInputTax ? -amount : amount;
        const costs: number[] = this.resolveUnnamed(read).map(net => -net).filter(net => Math.sign(net) === Math.sign(tax));
        const total: number = costs.reduce((sum, net) => sum + net, 0);
        // several of the same side share the costs, and the lines don't say how
        const isOnly: boolean = [...purchases.keys()].filter(id => this.isInputTax(id, read) === isInputTax && this.resolveRates(id, read).length > 0).length === 1;
        const found: FoundPurchaseNet[] = this.resolveRates(accountId, read).flatMap(rate => {
            const matching: number[] = costs.filter(net => this.isTaxOf(tax, net, rate));
            const [first] = matching;
            if (first != undefined) {
                return matching.every(net => net === first) ? [{ rate, net: first }] : [];
            }
            return isOnly && this.isTaxOf(tax, total, rate) ? [{ rate, net: total }] : [];
        });
        return found.length === 1 ? found[0] : undefined;
    }

    // a cent for the rounding
    private static isTaxOf(tax: number, net: number, rate: number): boolean {
        return Math.abs((net * rate / 100) - tax) <= 1;
    }

    private static readLines(
        lines: JournalEntryLine[],
        { rules, purchaseAccounts, method, fractionDigits }: JournalEntryVatLineContext
    ): ReadLines {
        const amounts: Map<string, number> = new Map();
        for (const { accountId, debit, credit } of lines) {
            if (accountId != undefined) {
                const [debits, credits]: number[] = [debit, credit]
                    .map(amount => BookkeepingAmountUtilities.resolveMinorUnits(amount ?? 0, fractionDigits));
                amounts.set(accountId, (amounts.get(accountId) ?? 0) + (credits ?? 0) - (debits ?? 0));
            }
        }
        const nets: Map<string, NetAccountRole[]> = new Map();
        const add: (accounts: { rate: number, accountId: string }[] | null | undefined, writtenOff: boolean) => void = (accounts, writtenOff) => {
            for (const { rate, accountId } of accounts?.filter(account => account.rate !== 0) ?? []) {
                nets.set(accountId, [...nets.get(accountId) ?? [], { rate, writtenOff }]);
            }
        };
        add(rules.revenueAccounts.filter(({ categoryCode }) => categoryCode === REVENUE_CATEGORY), false);
        add(rules.paymentDifferenceAccounts, false);
        add(rules.badDebtAccounts, true);
        const roles: Map<string, JournalEntryVatAccountRole[]> = this.resolveRoles(rules, purchaseAccounts);
        const isPurchase: (id: string) => boolean = id => roles.get(id)?.some(({ kinds }) => kinds != undefined) === true;
        const booked: [string, number][] = [...amounts].filter(([, amount]) => amount !== 0);
        const bank: Set<string> = new Set(rules.bankAccounts.map(({ accountId }) => accountId));
        return {
            rules,
            roles,
            nets,
            taxes: new Map(booked.filter(([id]) => roles.has(id) && !isPurchase(id))),
            purchases: new Map(booked.filter(([id]) => isPurchase(id))),
            others: new Map(booked.filter(([id]) => !roles.has(id))),
            isWaiting: method === VatMethod.RECEIVED
                && lines.some(({ accountId }) => accountId != undefined && accountId === rules.receivablesAccountId)
                && !lines.some(({ accountId }) => accountId != undefined && bank.has(accountId))
        };
    }

    private static resolveSettlement(rules: PostingRulesModel): Set<string> {
        return new Set([...rules.bankAccounts.map(({ accountId }) => accountId), ...rules.vatSettlementAccountIds ?? []]);
    }

    // input tax grows on the debit side, unlike the VAT of what is sold
    private static isInputTax(accountId: string, { roles }: ReadLines): boolean {
        return roles.get(accountId)?.every(role => role.case === VatCase.INPUT_TAX) === true;
    }

    private static resolveRates(accountId: string, { roles }: ReadLines): number[] {
        return [...new Set(roles.get(accountId)?.flatMap(({ rate }) => rate ?? []))].filter(rate => rate !== 0);
    }

    private static resolveTaxed(accountId: string, amount: number, found: FoundNet | undefined, read: ReadLines): JournalEntryVatRecord {
        const isInputTax: boolean = this.isInputTax(accountId, read);
        const sign: number = isInputTax ? -1 : 1;
        if (found != undefined) {
            return {
                case: isInputTax ? VatCase.INPUT_TAX : VatCase.TAXED,
                rate: found.rate,
                net: sign * found.net,
                tax: sign * amount,
                accountId,
                due: 'ENTRY',
                ...found.writtenOff === true ? { writtenOff: true } : {}
            };
        }
        // the lines don't say what the VAT is of, so the user does. The rate gives an amount to check, a cent off at most
        const [rate, other] = this.resolveRates(accountId, read);
        return {
            ...rate == undefined || other != undefined ? {} : { rate, net: sign * Math.round(amount * 100 / rate) },
            tax: sign * amount,
            accountId,
            due: 'ENTRY'
        };
    }

    private static findOnlyNet(accountId: string, read: ReadLines): FoundNet | undefined {
        const kinds: Set<VatCase> = new Set(read.roles.get(accountId)?.map(role => role.case));
        const found: FoundNet[] = this.resolveRates(accountId, read).flatMap(rate => this.findNet(accountId, rate, read) ?? []);
        return found.length === 1 && kinds.size === 1 ? found[0] : undefined;
    }

    private static findNet(accountId: string, rate: number, read: ReadLines): FoundNet | undefined {
        const { nets, taxes } = read;
        const tax: number = taxes.get(accountId) ?? 0;
        const isInputTax: boolean = this.isInputTax(accountId, read);
        const isOf: (net: number) => boolean = net => this.isTaxOf(tax, net, rate);
        const sumOf: (amounts: number[]) => number = amounts => amounts.reduce((sum, amount) => sum + amount, 0);
        const unnamed: number[] = this.resolveUnnamed(read);
        const candidates: number[] = unnamed.filter(amount => Math.sign(amount) === Math.sign(tax));
        const named: [string, number][] = isInputTax ? [] : this.resolveNamed(rate, read);
        if (named.length > 0) {
            const net: number = sumOf(named.map(([, amount]) => amount));
            const writtenOff: Set<boolean> = new Set(named.flatMap(([id]) => (nets.get(id) ?? []).map(role => role.writtenOff)));
            // something else sold beside it, without its VAT, is rather a mistake
            if (isOf(net)) {
                return candidates.length > 0 ? undefined : { rate, net, writtenOff: writtenOff.size === 1 ? writtenOff.has(true) : undefined };
            }
            // with a discount or something else sold, on an account the rules don't name
            const total: number = net + sumOf(unnamed);
            return taxes.size === 1 && !writtenOff.has(true) && net > 0 && isOf(total)
                ? { rate, net: total, writtenOff: false }
                : undefined;
        }
        const matching: number[] = candidates.filter(net => isOf(net));
        const [first] = matching;
        // what a supplier takes back and what the company never pays look the same
        const writtenOff: boolean | undefined = (isInputTax ? tax > 0 : tax < 0) ? undefined : false;
        if (first != undefined) {
            // a purchase may have something free of VAT beside it
            return matching.every(net => net === first) && (isInputTax || candidates.length === 1) ? { rate, net: first, writtenOff } : undefined;
        }
        return taxes.size === 1 && isOf(sumOf(candidates)) ? { rate, net: sumOf(candidates), writtenOff } : undefined;
    }

    // what the entry books on accounts the rules don't name, like a cost
    private static resolveUnnamed(read: ReadLines): number[] {
        const { rules, nets, others } = read;
        const known: Set<string | null | undefined> = new Set([
            ...this.resolveSettlement(rules),
            ...nets.keys(),
            ...rules.revenueAccounts.map(account => account.accountId),
            rules.receivablesAccountId,
            rules.payablesAccountId
        ]);
        return [...others].filter(([id]) => !known.has(id)).map(([, amount]) => amount);
    }

    // what the entry books on the accounts the rules name for revenue of a rate, what it is short of and what is never paid
    private static resolveNamed(rate: number, { nets, others }: ReadLines): [string, number][] {
        return [...others].filter(([id]) => nets.get(id)?.some(role => role.rate === rate));
    }

    private static resolveUntaxed({ rules, others }: ReadLines): JournalEntryVatRecord[] {
        const nets: Map<string, JournalEntryVatRecord & { net: number }> = new Map();
        for (const [id, amount] of others) {
            const [rule, ...further] = rules.revenueAccounts.filter(({ accountId }) => accountId === id);
            // an account of more than one kind leaves open what was sold
            const isOfOneKind: boolean = further.every(other => other.saleKind === rule?.saleKind);
            const read: JournalEntryVatRecord | undefined = rule == undefined
                ? undefined
                : this.findUntaxed(isOfOneKind ? rule : { ...rule, saleKind: undefined });
            if (read != undefined) {
                const key: string = `${read.case} ${read.saleKind ?? ''}`;
                nets.set(key, { ...read, net: (nets.get(key)?.net ?? 0) + amount, due: 'ENTRY' });
            }
        }
        return [...nets.values()].filter(({ net }) => net !== 0);
    }

    // what is sold on a revenue account without VAT, undefined for one with VAT and for one that leaves it open
    private static findUntaxed({ categoryCode, rate, saleKind }: PostingRuleRevenueAccountModel): JournalEntryVatRecord | undefined {
        if (categoryCode === 'E') {
            return { case: VatCase.EXEMPT };
        }
        if (UNCHARGED_CATEGORIES.has(categoryCode)) {
            return saleKind == undefined ? undefined : { case: VatCase.UNCHARGED, saleKind };
        }
        return rate === 0 && ['S', 'Z'].includes(categoryCode) ? { case: VatCase.TAXED, rate: 0 } : undefined;
    }

    private static findObstacle(records: JournalEntryVatRecord[], read: ReadLines, isPaymentTaxed: boolean): JournalEntryVatObstacle | undefined {
        const { taxes } = read;
        for (const [accountId, tax] of taxes) {
            const [rate, other] = this.resolveRates(accountId, read);
            const named: [string, number][] = rate == undefined || this.isInputTax(accountId, read) ? [] : this.resolveNamed(rate, read);
            const expected: number = Math.round(named.reduce((sum, [, amount]) => sum + amount, 0) * (rate ?? 0) / 100);
            const isRead: boolean = records.some(record => record.accountId === accountId && record.case != undefined);
            if (!isRead && rate != undefined && other == undefined && expected !== 0 && Math.abs(expected - tax) > 1) {
                return { kind: 'OTHER_AMOUNT', accountId, rate, tax, expected };
            }
        }
        const withoutVat: JournalEntryVatObstacle | undefined = this.findWithoutVat(read);
        if (withoutVat != undefined) {
            return withoutVat;
        }
        if (isPaymentTaxed && this.isCustomerPayment(records, read)) {
            return { kind: 'CUSTOMER_PAYMENT' };
        }
        // rather the wrong account for the input tax of an invoice that bills VAT
        const alone: string | undefined = records.find(record => {
            return record.case === 'BUYER_INPUT_TAX' && record.rate != undefined && !records.some(owed => this.isOwedFor(owed, record, read));
        })?.accountId;
        if (alone != undefined) {
            return { kind: 'NOT_OWED', accountId: alone };
        }
        return this.isUnclear(records, read) ? { kind: 'UNCLEAR' } : this.findOtherAccount(records, read);
    }

    // revenue, or what a customer pays less or never, of a rate whose VAT no line has. What moves between accounts of the
    // same rates adds up to nothing
    private static findWithoutVat({ roles, nets, taxes, others }: ReadLines): JournalEntryVatObstacle | undefined {
        const groups: Map<string, { rates: number[], accountIds: string[], net: number }> = new Map();
        for (const [id, amount] of others) {
            const rates: number[] = [...new Set(nets.get(id)?.map(({ rate }) => rate))].sort((a, b) => a - b);
            const key: string = rates.join(' ');
            const { accountIds = [], net = 0 } = groups.get(key) ?? {};
            groups.set(key, { rates, accountIds: [...accountIds, id], net: net + amount });
        }
        const isTaxed: (rates: number[]) => boolean = rates => [...taxes.keys()].some(id => roles.get(id)?.some(role => {
            return role.case === VatCase.TAXED && role.rate != undefined && rates.includes(role.rate);
        }));
        const found: { rates: number[], accountIds: string[] } | undefined
            = [...groups.values()].find(({ rates, net }) => rates.length > 0 && net !== 0 && !isTaxed(rates));
        return found == undefined ? undefined : { kind: 'REVENUE_WITHOUT_VAT', rates: found.rates, accountIds: found.accountIds };
    }

    // whether a record is the VAT owed on what another one deducts
    private static isOwedFor(owed: JournalEntryVatRecord, deducted: JournalEntryVatRecord, { roles }: ReadLines): boolean {
        const [kinds, others]: string[][] = [owed, deducted]
            .map(({ accountId }) => this.resolveKindsOf(roles.get(accountId ?? '')).map(({ name }) => name));
        return owed.case === 'BUYER_VAT'
            && owed.rate === deducted.rate
            && Math.sign(owed.tax ?? 0) === Math.sign(deducted.tax ?? 0)
            && kinds?.some(name => others?.includes(name)) === true;
    }

    private static isUnclear(records: JournalEntryVatRecord[], { rules, others }: ReadLines): boolean {
        const keys: string[] = records.filter(({ accountId }) => accountId != undefined).map(({ case: kind, rate }) => {
            // a cost is of one supplier, who bills its VAT or doesn't
            return `${kind === 'BUYER_INPUT_TAX' ? VatCase.INPUT_TAX : kind} ${rate}`;
        });
        const settled: Set<string | null | undefined> = new Set([
            ...rules.revenueAccounts.map(({ accountId }) => accountId),
            ...rules.bankAccounts.map(({ accountId }) => accountId),
            rules.receivablesAccountId
        ]);
        return records.length === 0
            || records.some(record => record.case == undefined)
            // two accounts of the same VAT share the amounts before tax, and the lines don't say how
            || new Set(keys).size !== keys.length
            // without VAT, revenue moved to another fiscal year looks like a sale unless a customer pays or owes it
            || (records.some(({ accountId }) => accountId == undefined) && [...others.keys()].some(id => !settled.has(id)));
    }

    // the money a customer pays can make VAT owed that another entry booked, which the lines don't name
    private static isCustomerPayment(records: JournalEntryVatRecord[], { rules, others }: ReadLines): boolean {
        const taken: number = others.get(rules.receivablesAccountId ?? '') ?? 0;
        const explained: number = records
            .filter(record => JournalEntryVatTradeUtilities.isOfSale(record))
            .reduce((sum, { net, tax }) => sum + (net ?? 0) + (tax ?? 0), 0);
        return taken > 0 && taken + explained !== 0;
    }

    // the VAT of a sale waits by payments until the customer paid, and is on another account until then
    private static findOtherAccount(records: JournalEntryVatRecord[], { rules, roles, isWaiting }: ReadLines): JournalEntryVatObstacle | undefined {
        for (const { case: kind, rate, tax, accountId } of records) {
            if (kind !== VatCase.TAXED || accountId == undefined) {
                continue;
            }
            const isDue: boolean = roles.get(accountId)?.some(role => role.due) === true;
            const other: string | undefined = (isWaiting ? rules.outputTaxNotDueAccounts : rules.outputTaxAccounts)
                ?.find(rule => rule.rate === rate)?.accountId;
            if (isWaiting && isDue && other != undefined && (tax ?? 0) > 0) {
                return { kind: 'STILL_WAITS', accountId: other, bookedOn: accountId };
            }
            if (!isWaiting && !isDue) {
                return other == undefined ? { kind: 'UNCLEAR' } : { kind: 'IS_OWED', accountId: other, bookedOn: accountId };
            }
        }
        return undefined;
    }
}