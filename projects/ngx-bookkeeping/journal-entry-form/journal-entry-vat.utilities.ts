import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingPerformanceUtilities, BookkeepingVatMethodUtilities } from '@service-soft/ngx-bookkeeping/api';
import { BookkeepingVatMethodModel, NewVatRecordModel, PostingRuleSetModel, PostingRulesModel, VatCase, VatMethod, VatPaymentAccountsModel, VatPaymentKindModel, VatNumberRule, VatPurchaseAccountDetailsModel, VatPurchaseAccountKindModel, VatStatedKindModel } from 'zibri-contract';

import { JournalEntryVatAccountUtilities } from './journal-entry-vat-account.utilities';
import { JournalEntryVatBooks } from './journal-entry-vat-books.model';
import { JournalEntryVatFix } from './journal-entry-vat-fix.model';
import { JournalEntryVatLineContext } from './journal-entry-vat-line-context.model';
import { JournalEntryVatLineUtilities } from './journal-entry-vat-line.utilities';
import { JournalEntryVatOpenTrade } from './journal-entry-vat-open-trade.model';
import { JournalEntryVatPurchaseUtilities } from './journal-entry-vat-purchase.utilities';
import { JournalEntryVatReading } from './journal-entry-vat-reading.model';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntryVatRecordUtilities } from './journal-entry-vat-record.utilities';
import { JournalEntryVatSaleUtilities } from './journal-entry-vat-sale.utilities';
import { JournalEntryVatTrade } from './journal-entry-vat-trade.model';
import { JournalEntryVatTradeUtilities } from './journal-entry-vat-trade.utilities';
import { type JournalEntry } from './journal-entry.entity';

/**
 * The accounts of the posting rules that hold VAT.
 */
type VatAccountsKey = 'outputTaxAccounts' | 'outputTaxNotDueAccounts' | 'inputTaxAccounts' | 'inputTaxNotDueAccounts';

/**
 * What an entry sells and buys on accounts by which it is asked for its VAT.
 */
type EntryTrades = {
    /**
     * What it sells, undefined for nothing.
     */
    sale?: JournalEntryVatTrade,
    /**
     * What it buys, undefined for nothing.
     */
    purchase?: JournalEntryVatTrade
};

/**
 * What a JournalEntry means for the VAT, by its lines or as the user describes it, and what it asks for that.
 */
export abstract class JournalEntryVatUtilities {
    /**
     * Resolves the posting rules of a day, with the VAT accounts of every other day as well, as VAT booked on one of them
     * earlier is still paid or taken back on it.
     * @param ruleSets - The posting rules of the books.
     * @param day - The day at midnight UTC.
     * @returns The rules, or undefined for a day before the first.
     */
    static resolveRules(ruleSets: PostingRuleSetModel[], day: Date): PostingRulesModel | undefined {
        const rules: PostingRulesModel | undefined = this.findRulesOfDay(ruleSets, day);
        if (rules == undefined) {
            return undefined;
        }
        const current: Set<string> = new Set(JournalEntryVatRecordUtilities.resolveVatAccountIds(rules, []));
        const resolveAccounts: (key: VatAccountsKey) => PostingRulesModel['outputTaxAccounts'] = key => [
            ...rules[key] ?? [],
            // an account the rules of the day name holds what they say, whatever it held before
            ...ruleSets.flatMap(ruleSet => ruleSet.rules[key] ?? []).filter(({ accountId }) => !current.has(accountId))
        ];
        return {
            ...rules,
            outputTaxAccounts: resolveAccounts('outputTaxAccounts'),
            outputTaxNotDueAccounts: resolveAccounts('outputTaxNotDueAccounts'),
            inputTaxAccounts: resolveAccounts('inputTaxAccounts'),
            inputTaxNotDueAccounts: resolveAccounts('inputTaxNotDueAccounts'),
            bankAccounts: [...rules.bankAccounts, ...ruleSets.flatMap(ruleSet => ruleSet.rules.bankAccounts)],
            vatSettlementAccountIds: [...new Set(ruleSets.flatMap(ruleSet => ruleSet.rules.vatSettlementAccountIds ?? []))]
        };
    }

    /**
     * Whether an entry needs to say what it means for the VAT: one of books with a VAT method, from its first day on or of
     * work done since, that books VAT, revenue or what customers pay less, or by payments money a customer paid. While the
     * company charges no VAT, only one that books VAT does. A posted one always does, unless it only needs to say what the VAT
     * of something bought or sold is.
     * @param entry - The values of the form.
     * @returns Whether it does.
     */
    static isAsked(entry: Partial<JournalEntry>): boolean {
        const rules: PostingRulesModel | undefined = this.findRules(entry);
        if (rules == undefined || entry.postingDate == undefined) {
            return false;
        }
        const { sale, purchase }: EntryTrades = this.resolveTrades(entry);
        if (entry.postedOn != undefined && sale == undefined && purchase == undefined) {
            return true;
        }
        if (!this.isWithinMethod(entry)) {
            return false;
        }
        const amounts: Map<string, number> = this.resolveAmounts(entry);
        if (JournalEntryVatRecordUtilities.resolveVatAccountIds(rules, this.getPurchaseAccounts(entry)).some(id => (amounts.get(id) ?? 0) !== 0)) {
            return true;
        }
        if (this.isVatFree(entry)) {
            return false;
        }
        // revenue that only moves between accounts of the same VAT changes nothing about it
        const revenue: Map<string, number> = new Map();
        for (const { categoryCode, rate, accountId, saleKinds } of JournalEntryVatTradeUtilities.resolveNamedAccounts(rules)) {
            const key: string = [categoryCode, rate, ...saleKinds].join(' ');
            revenue.set(key, (revenue.get(key) ?? 0) + (amounts.get(accountId) ?? 0));
        }
        if ([...revenue.values()].some(amount => amount !== 0)) {
            return true;
        }
        const receivablesAccountId: string | null | undefined = rules.receivablesAccountId;
        return this.isPaymentTaxed(entry) && receivablesAccountId != undefined && (amounts.get(receivablesAccountId) ?? 0) > 0;
    }

    /**
     * Resolves what the lines of an entry say about its VAT.
     * @param entry - The values of the form.
     * @returns The reading, or undefined for an entry that needs to say nothing.
     */
    static resolveReading(entry: Partial<JournalEntry>): JournalEntryVatReading | undefined {
        const context: JournalEntryVatLineContext | undefined = this.findLineContext(entry);
        return context == undefined || !this.isAsked(entry)
            ? undefined
            : JournalEntryVatLineUtilities.resolveReading(entry.lines ?? [], context);
    }

    /**
     * Resolves how the lines of an entry change so that they say what its VAT is for.
     * @param entry - The values of the form.
     * @returns The change, or undefined for one posted already, and where nothing certain corrects the lines.
     */
    static resolveFix(entry: Partial<JournalEntry>): JournalEntryVatFix | undefined {
        const context: JournalEntryVatLineContext | undefined = this.findLineContext(entry);
        const { obstacle } = this.resolveReading(entry) ?? {};
        return context == undefined || obstacle == undefined || entry.postedOn != undefined
            ? undefined
            : JournalEntryVatLineUtilities.resolveFix(entry.lines ?? [], obstacle, context);
    }

    /**
     * Whether the user describes what an entry means for the VAT.
     * @param entry - The values of the form.
     * @returns Whether they do.
     */
    static isDescribed(entry: Partial<JournalEntry>): boolean {
        return entry.vatSource === 'RECORDS' && this.isAsked(entry);
    }

    /**
     * Whether an entry needs the day its document was received, as that decides the month its input tax is deducted in: one
     * whose document is of another month than the one it is posted in. Input tax taken back counts once the price changed.
     * @param entry - The values of the form.
     * @returns Whether it does.
     */
    static isReceivedOnAsked(entry: Partial<JournalEntry>): boolean {
        const { obstacle, records = [] } = this.isDescribed(entry) ? {} : this.resolveReading(entry) ?? {};
        const documentDate: Date = BookkeepingDayUtilities.resolveDay(entry.documentDate ?? new Date());
        const postedOn: Date = BookkeepingDayUtilities.resolveDay(entry.postedOn ?? new Date());
        return obstacle == undefined
            && records.some(({ case: kind, tax = 0 }) => kind === VatCase.INPUT_TAX && tax >= 0)
            && !BookkeepingDayUtilities.isSameMonth(documentDate, postedOn);
    }

    /**
     * Resolves what may have been bought, where an account holds the VAT of several, which the form asks for.
     * @param entry - The values of the form.
     * @returns The kinds, none where nothing is open.
     */
    static resolvePurchaseKinds(entry: Partial<JournalEntry>): VatPurchaseAccountKindModel[] {
        return this.isDescribed(entry) ? [] : this.resolveReading(entry)?.purchaseKinds ?? [];
    }

    /**
     * Whether an entry needs the days of what it books, as the month of VAT the company owes itself, or of import VAT,
     * depends on them. What takes it back counts in the month of the document.
     * @param entry - The values of the form.
     * @returns Whether it does.
     */
    static isPerformanceAsked(entry: Partial<JournalEntry>): boolean {
        return entry.postedOn == undefined && this.hasOpenPurchase(entry);
    }

    /**
     * Whether a posted entry needs the day such VAT counts on, as it says no days that can't be added any more.
     * @param entry - The values of the form.
     * @returns Whether it does.
     */
    static isOwedOnAsked(entry: Partial<JournalEntry>): boolean {
        return entry.postedOn != undefined
            && entry.performanceStart == undefined
            && entry.performanceEnd == undefined
            && !this.isDescribed(entry)
            && this.hasOpenPurchase(entry);
    }

    /**
     * Finds what was bought, by which the VAT an entry says the company owes itself counts.
     * @param entry - The values of the form.
     * @returns The kind, or undefined while it is open and for an entry without such VAT.
     */
    static findPurchaseKind(entry: Partial<JournalEntry>): VatPurchaseAccountKindModel | undefined {
        const name: string | undefined = this.resolveReading(entry)?.records.find(({ kind }) => kind != undefined)?.kind;
        return JournalEntryVatPurchaseUtilities.findKind(this.getPurchaseAccounts(entry), name);
    }

    /**
     * Finds what an entry sells on accounts the posting rules name for no VAT rate that its VAT says nothing about, like a
     * machine sold used or a discount. One whose lines are to be corrected first isn't asked.
     * @param entry - The values of the form.
     * @returns The accounts, the amount and what to ask about it, or undefined for an entry that needs to say nothing.
     */
    static findOpenSale(entry: Partial<JournalEntry>): JournalEntryVatOpenTrade | undefined {
        const { sale }: EntryTrades = this.resolveTrades(entry);
        const records: JournalEntryVatRecord[] | undefined = this.findSaidRecords(entry);
        if (sale == undefined || records == undefined) {
            return undefined;
        }
        const amount: number = JournalEntryVatTradeUtilities.resolveOpenSale(
            sale,
            records,
            this.findRules(entry),
            this.resolveAmounts(entry),
            this.resolveFractionDigits(entry)
        );
        return this.findOpenTrade(entry, { ...sale, amount });
    }

    /**
     * Finds what an entry buys, and pays or owes, that its VAT says nothing about. Balances from before the books aren't
     * asked, and neither is an entry whose lines are to be corrected first.
     * @param entry - The values of the form.
     * @returns The accounts, the amount and what to ask about it, or undefined for an entry that needs to say nothing.
     */
    static findOpenPurchase(entry: Partial<JournalEntry>): JournalEntryVatOpenTrade | undefined {
        const records: JournalEntryVatRecord[] | undefined = this.findSaidRecords(entry);
        const isSale: boolean = this.findAnswer(this.findOpenSale(entry), entry.vatOfSale)?.vatCase === VatCase.EXEMPT
            || records?.some(record => (record.net ?? 0) > 0 && JournalEntryVatTradeUtilities.isOfSale(record)) === true;
        const { purchase }: EntryTrades = this.resolveTrades(entry, isSale);
        const accounts: VatPaymentAccountsModel | undefined = entry.vatBooks?.paymentAccounts;
        if (purchase == undefined || records == undefined || accounts == undefined) {
            return undefined;
        }
        const amounts: Map<string, number> = this.resolveAmounts(entry);
        const amount: number = JournalEntryVatTradeUtilities.resolveOpenPurchase(
            purchase,
            records,
            JournalEntryVatTradeUtilities.resolveSoldIds(accounts, this.findRules(entry)),
            amounts,
            this.resolveFractionDigits(entry)
        );
        // the account that holds just what is left is the one to say something about
        const left: string | undefined = purchase.accountIds.find(id => amounts.get(id) === -amount);
        return this.findOpenTrade(entry, { accountIds: left == undefined ? purchase.accountIds : [left], amount });
    }

    /**
     * Resolves what a return states apart of what an entry sells exempt from VAT, by its lines or by what the user said of
     * something sold on another account.
     * @param entry - The values of the form.
     * @returns The kinds, none for an entry that sells nothing exempt.
     */
    static resolveStatedKinds(entry: Partial<JournalEntry>): VatStatedKindModel[] {
        const isSold: boolean = this.findClearRecords(entry).some(record => record.case === VatCase.EXEMPT)
            || this.findAnswer(this.findOpenSale(entry), entry.vatOfSale)?.vatCase === VatCase.EXEMPT;
        return isSold ? JournalEntryVatSaleUtilities.findStatedKinds(entry.vatBooks?.statedKinds ?? [], VatCase.EXEMPT) : [];
    }

    /**
     * Finds what the VAT ID of the customer decides for what an entry sells, as its lines say it.
     * @param entry - The values of the form.
     * @returns The rule, the one of something that is only free of VAT with it first, or undefined where nothing depends on it.
     */
    static findVatNumberRule(entry: Partial<JournalEntry>): VatNumberRule | undefined {
        const rules: (VatNumberRule | undefined)[] = this.findClearRecords(entry)
            .map(record => JournalEntryVatSaleUtilities.findVatNumberRule(entry.vatBooks?.unchargedKinds ?? [], record));
        return rules.includes(VatNumberRule.CONDITION) ? VatNumberRule.CONDITION : rules.find(rule => rule != undefined);
    }

    /**
     * Whether an entry takes VAT back, and no account says whether the price changed or it won't be paid.
     * @param entry - The values of the form.
     * @returns Whether it does.
     */
    static isReasonAsked(entry: Partial<JournalEntry>): boolean {
        return !this.isDescribed(entry) && this.resolveReading(entry)?.isReasonOpen === true;
    }

    /**
     * Resolves the day the VAT of a record read from the lines is owed or deducted on, as the api works it out. That of
     * what was bought from a supplier who bills no VAT depends on the law, unless it is taken back.
     * @param record - The record.
     * @param entry - The values of the form.
     * @returns The day at midnight UTC, `WAITS` for VAT that waits for a payment, `BY_LAW` for something sold without VAT
     * that is paid in an earlier month than its work is done in, whose month depends on the law, or undefined while the form
     * asks for the day the document was received.
     */
    static resolveOwedOn(record: JournalEntryVatRecord, entry: Partial<JournalEntry>): Date | 'WAITS' | 'BY_LAW' | undefined {
        const rules: PostingRulesModel | undefined = this.findRules(entry);
        const documentDate: Date = BookkeepingDayUtilities.resolveDay(entry.documentDate ?? new Date());
        const performedOn: Date = BookkeepingPerformanceUtilities.resolveDays(entry).performanceEnd ?? documentDate;
        const isDue: boolean = rules != undefined
            && JournalEntryVatLineUtilities.resolveRoles(rules, this.getPurchaseAccounts(entry)).get(record.accountId ?? '')?.every(role => !role.due) !== true;
        if (rules == undefined || !isDue) {
            return 'WAITS';
        }
        const booked: Set<string | undefined> = new Set(entry.lines?.map(({ accountId }) => accountId));
        const isPayment: boolean = rules.bankAccounts.some(({ accountId }) => booked.has(accountId));
        const later: (a: Date, b: Date) => Date = (a, b) => a < b ? b : a;
        const isTakenBack: boolean = (record.tax ?? 0) < 0 || (record.net ?? 0) < 0;
        const isPurchase: boolean = record.case === VatCase.INPUT_TAX || JournalEntryVatPurchaseUtilities.isPurchase(record.case);
        // stated for the work whatever the method, and what is taken back once that happens
        if (record.case === VatCase.UNCHARGED) {
            const isEarly: boolean = isPayment && documentDate < performedOn && !BookkeepingDayUtilities.isSameMonth(documentDate, performedOn);
            return isEarly ? 'BY_LAW' : isTakenBack ? later(documentDate, performedOn) : performedOn;
        }
        // what is taken back counts once the price changed, whenever the work was done
        if (isPurchase || (isTakenBack && this.resolveMethod(entry) === VatMethod.INVOICED)) {
            if (isTakenBack || !this.isReceivedOnAsked(entry)) {
                return isPayment ? documentDate : later(documentDate, performedOn);
            }
            const receivedOn: Date | undefined = entry.vatReceivedOn == undefined ? undefined : BookkeepingDayUtilities.resolveDay(entry.vatReceivedOn);
            return receivedOn == undefined || isPayment ? receivedOn : later(receivedOn, performedOn);
        }
        if (this.resolveMethod(entry) === VatMethod.INVOICED) {
            return isPayment && documentDate < performedOn ? documentDate : performedOn;
        }
        // something sold without VAT doesn't wait, as no account holds what waits
        return !isPayment && (record.tax ?? 0) !== 0 && booked.has(rules.receivablesAccountId ?? '') ? 'WAITS' : documentDate;
    }

    /**
     * Resolves what changes once the user chose where the VAT comes from: the records to describe start with what the lines
     * say, and lines to correct are corrected.
     * @param entry - The values of the form.
     * @returns The values that change.
     */
    static resolveSourceChange(entry: Partial<JournalEntry>): Partial<JournalEntry> {
        if (entry.vatSource === 'FIXED_LINES') {
            const fix: JournalEntryVatFix | undefined = this.resolveFix(entry);
            return { vatSource: 'LINES', ...fix == undefined ? {} : { lines: fix.lines } };
        }
        const rules: PostingRulesModel | undefined = this.findRules(entry);
        if (entry.vatSource !== 'RECORDS' || rules == undefined) {
            return {};
        }
        const records: JournalEntryVatRecord[] = this.resolveReadRecords(entry);
        const rulesOfDay: PostingRulesModel | undefined = entry.postedOn == undefined
            ? this.findRulesOfDay(entry.vatBooks?.ruleSets ?? [], BookkeepingDayUtilities.resolveDay(entry.postingDate ?? new Date()))
            : undefined;
        return {
            vatAccounts: JournalEntryVatAccountUtilities.resolveAccounts(rules, rulesOfDay, this.getPurchaseAccounts(entry)),
            vatRecords: records.length > 0 ? records : [{ due: 'ENTRY' }]
        };
    }

    /**
     * Resolves what an entry means for the VAT, as the api takes it: as the user describes it, or as the lines say, with
     * what the form asked beside.
     * @param entry - The values of the form, which leave nothing open.
     * @returns The records, none for an entry that needs to say nothing.
     */
    static resolveRecords(entry: Partial<JournalEntry>): NewVatRecordModel[] {
        const records: JournalEntryVatRecord[] = this.isDescribed(entry)
            ? entry.vatRecords ?? []
            : this.resolveReadRecords(entry).map(record => {
                const day: Date | undefined = this.resolveAskedDay(record, entry);
                return {
                    ...record,
                    ...day == undefined ? {} : { due: 'DAY', owedOn: day },
                    ...this.isReasonAsked(entry) && (record.tax ?? 0) < 0 && !JournalEntryVatPurchaseUtilities.isPurchase(record.case)
                        ? { writtenOff: entry.vatReason === 'UNPAID' }
                        : {}
                };
            });
        const fractionDigits: number = this.resolveFractionDigits(entry);
        // the form is only sent once each answer is one a record says, as the others need an expense or other lines
        const answers: [JournalEntryVatOpenTrade | undefined, string | undefined][] = [
            [this.findOpenSale(entry), entry.vatOfSale],
            [this.findOpenPurchase(entry), entry.vatOfPurchase]
        ];
        const said: { vatCase: VatCase | null | undefined, amount: number }[] = answers.map(([open, name]) => {
            return { vatCase: this.findAnswer(open, name)?.vatCase, amount: open?.amount ?? 0 };
        });
        const { purchaseAccounts = [], unchargedKinds = [], statedKinds = [] }: Partial<JournalEntryVatBooks> = entry.vatBooks ?? {};
        return [
            ...JournalEntryVatRecordUtilities.resolveRecords(records, fractionDigits, { purchaseAccounts, unchargedKinds, statedKinds }),
            ...said
                .filter(({ vatCase }) => vatCase === VatCase.EXEMPT)
                .map(({ amount }) => ({
                    case: VatCase.EXEMPT,
                    ...JournalEntryVatSaleUtilities.resolveDetails({ case: VatCase.EXEMPT, statedKind: entry.vatStatedKind }, unchargedKinds, statedKinds),
                    net: BookkeepingAmountUtilities.resolveDecimal(amount, fractionDigits)
                })),
            // one is enough for everything an entry leaves open
            ...said.some(({ vatCase }) => vatCase === VatCase.NO_EFFECT) ? [{ case: VatCase.NO_EFFECT }] : []
        ];
    }

    /**
     * Finds an answer about what an entry buys or sells.
     * @param open - What its VAT says nothing about, undefined for nothing.
     * @param name - The name of the answer, undefined for none yet.
     * @returns The answer.
     */
    static findAnswer(open: JournalEntryVatOpenTrade | undefined, name: string | undefined): VatPaymentKindModel | undefined {
        return open?.question.kinds.find(kind => kind.name === name);
    }

    // what the lines say, with what the form asks about it beside
    private static resolveReadRecords(entry: Partial<JournalEntry>): JournalEntryVatRecord[] {
        const { vatCustomerNumber: vatNumber, vatStatedKind: statedKind } = entry;
        return (this.resolveReading(entry)?.records ?? []).map(record => ({
            ...record,
            ...record.case === VatCase.UNCHARGED && vatNumber != undefined ? { vatNumber } : {},
            ...record.case === VatCase.EXEMPT && statedKind != undefined ? { statedKind } : {}
        }));
    }

    // what the lines say, none while they are to be corrected first or the user describes the VAT
    private static findClearRecords(entry: Partial<JournalEntry>): JournalEntryVatRecord[] {
        const { obstacle, records = [] }: Partial<JournalEntryVatReading> = this.isDescribed(entry) ? {} : this.resolveReading(entry) ?? {};
        return obstacle == undefined ? records : [];
    }

    private static findOpenTrade(entry: Partial<JournalEntry>, trade: JournalEntryVatTrade): JournalEntryVatOpenTrade | undefined {
        const question: JournalEntryVatOpenTrade['question'] | undefined = entry.vatBooks?.paymentAccounts.questions
            .find(({ accountIds }) => accountIds.some(id => trade.accountIds.includes(id)));
        return question == undefined || trade.amount === 0 ? undefined : { ...trade, question };
    }

    // entries before the first VAT method and of a time without VAT sell and buy nothing that matters for it, and balances from
    // before the books are bought by nobody
    private static resolveTrades(entry: Partial<JournalEntry>, isSale: boolean = false): EntryTrades {
        const accounts: VatPaymentAccountsModel | undefined = entry.vatBooks?.paymentAccounts;
        if (accounts == undefined || !this.isWithinMethod(entry) || this.isVatFree(entry)) {
            return {};
        }
        const amounts: Map<string, number> = this.resolveAmounts(entry);
        return {
            sale: JournalEntryVatTradeUtilities.findSale(accounts, this.findRules(entry), amounts),
            purchase: this.isOpening(entry) ? undefined : JournalEntryVatTradeUtilities.findPurchase(accounts, amounts, isSale)
        };
    }

    // undefined for one with a record to fill in, which may still say it, and for one that nothing changes the VAT of
    private static findSaidRecords(entry: Partial<JournalEntry>): JournalEntryVatRecord[] | undefined {
        const { obstacle, records = [] }: Partial<JournalEntryVatReading> = this.isDescribed(entry)
            ? { records: entry.vatRecords ?? [] }
            : this.resolveReading(entry) ?? {};
        const isOpen: boolean = records.some(record => record.case === VatCase.NO_EFFECT || JournalEntryVatTradeUtilities.isUnfinished(record));
        return obstacle != undefined || isOpen ? undefined : records;
    }

    // work done since the first method is of a return of the books, also when it is booked before
    private static isWithinMethod({ vatBooks, postingDate, performanceStart, performanceEnd }: Partial<JournalEntry>): boolean {
        return [postingDate, performanceEnd ?? performanceStart].some(day => {
            return day != undefined
                && BookkeepingVatMethodUtilities.findApplying(vatBooks?.methods ?? [], BookkeepingDayUtilities.resolveDay(day)) != undefined;
        });
    }

    // what is posted while the company charges no VAT, unless the work was done while it did
    private static isVatFree(entry: Partial<JournalEntry>): boolean {
        const methods: BookkeepingVatMethodModel[] = entry.vatBooks?.methods ?? [];
        return this.resolveMethodDays(entry).every(day => BookkeepingVatMethodUtilities.isVatFree(methods, day));
    }

    // whether what a customer pays can make VAT owed
    private static isPaymentTaxed(entry: Partial<JournalEntry>): boolean {
        const methods: BookkeepingVatMethodModel[] = entry.vatBooks?.methods ?? [];
        const [postedOn]: [Date, Date] = this.resolveMethodDays(entry);
        return this.resolveMethod(entry) === VatMethod.RECEIVED || BookkeepingVatMethodUtilities.isWaitingPossible(methods, postedOn);
    }

    // the day an entry is posted on and the one its work was done on, today for a form without them
    private static resolveMethodDays(entry: Partial<JournalEntry>): [postedOn: Date, performedOn: Date] {
        const postedOn: Date = BookkeepingDayUtilities.resolveDay(entry.postingDate ?? new Date());
        return [postedOn, BookkeepingPerformanceUtilities.resolvePerformedOn(entry, undefined) ?? postedOn];
    }

    // the local day the form asked for, undefined for a record whose day the api works out
    private static resolveAskedDay(record: JournalEntryVatRecord, entry: Partial<JournalEntry>): Date | undefined {
        if ((record.tax ?? 0) < 0) {
            return undefined;
        }
        if (JournalEntryVatPurchaseUtilities.isPurchase(record.case)) {
            return this.isOwedOnAsked(entry) ? entry.vatOwedOn : undefined;
        }
        const day: Date | 'WAITS' | 'BY_LAW' | undefined = this.isReceivedOnAsked(entry) && record.case === VatCase.INPUT_TAX
            ? this.resolveOwedOn(record, entry)
            : undefined;
        return day instanceof Date ? BookkeepingDayUtilities.resolveLocalDate(day) : undefined;
    }

    // whether the entry books VAT the company owes itself, or import VAT, that no one says the day of
    private static hasOpenPurchase(entry: Partial<JournalEntry>): boolean {
        const records: JournalEntryVatRecord[] = this.isDescribed(entry) ? entry.vatRecords ?? [] : this.resolveReading(entry)?.records ?? [];
        return records.some(({ case: kind, net = 0, tax = 0, due }) => {
            return JournalEntryVatPurchaseUtilities.isPurchase(kind) && net >= 0 && tax >= 0 && due !== 'DAY';
        });
    }

    private static getPurchaseAccounts({ vatBooks }: Partial<JournalEntry>): VatPurchaseAccountDetailsModel[] {
        return vatBooks?.purchaseAccounts ?? [];
    }

    private static findLineContext(entry: Partial<JournalEntry>): JournalEntryVatLineContext | undefined {
        const rules: PostingRulesModel | undefined = this.findRules(entry);
        return rules == undefined ? undefined : {
            rules,
            purchaseAccounts: this.getPurchaseAccounts(entry),
            method: this.resolveMethod(entry),
            isPaymentTaxed: this.isPaymentTaxed(entry),
            fractionDigits: this.resolveFractionDigits(entry),
            purchaseKind: entry.vatPurchaseKind
        };
    }

    // the method of the day the work was done, which the VAT of a sale keeps when the method changes
    private static resolveMethod(entry: Partial<JournalEntry>): VatMethod {
        const [, performedOn]: [Date, Date] = this.resolveMethodDays(entry);
        return BookkeepingVatMethodUtilities.resolveMethodOfWork(entry.vatBooks?.methods ?? [], performedOn);
    }

    private static resolveFractionDigits({ currency }: Partial<JournalEntry>): number {
        return BookkeepingAmountUtilities.resolveCurrencyFractionDigits(currency);
    }

    private static findRules({ vatBooks, postingDate }: Partial<JournalEntry>): PostingRulesModel | undefined {
        return vatBooks == undefined || postingDate == undefined
            ? undefined
            : this.resolveRules(vatBooks.ruleSets, BookkeepingDayUtilities.resolveDay(postingDate));
    }

    private static findRulesOfDay(ruleSets: PostingRuleSetModel[], day: Date): PostingRulesModel | undefined {
        return ruleSets
            .filter(({ validFrom }) => validFrom <= day)
            .reduce<PostingRuleSetModel | undefined>(
                (latest, ruleSet) => latest == undefined || ruleSet.validFrom > latest.validFrom ? ruleSet : latest,
                undefined
            )?.rules;
    }

    // balances from before the books buy nothing: an entry of the first day against the equity, without income and expenses
    private static isOpening({ vatBooks, postingDate, lines = [] }: Partial<JournalEntry>): boolean {
        const { openingBalances }: Partial<VatPaymentAccountsModel> = vatBooks?.paymentAccounts ?? {};
        if (openingBalances == undefined || postingDate == undefined || BookkeepingDayUtilities.resolveDay(postingDate) > openingBalances.day) {
            return false;
        }
        const isOnOneOf: (ids: string[]) => boolean = ids => lines.some(({ accountId }) => accountId != undefined && ids.includes(accountId));
        return isOnOneOf(openingBalances.equityAccountIds) && !isOnOneOf(openingBalances.incomeStatementAccountIds);
    }

    // the credits less the debits of each account, in minor units.
    private static resolveAmounts(entry: Partial<JournalEntry>): Map<string, number> {
        const fractionDigits: number = this.resolveFractionDigits(entry);
        const amounts: Map<string, number> = new Map();
        for (const { accountId, debit, credit } of entry.lines ?? []) {
            if (accountId != undefined) {
                const amount: number = BookkeepingAmountUtilities.resolveMinorUnits(credit ?? 0, fractionDigits)
                    - BookkeepingAmountUtilities.resolveMinorUnits(debit ?? 0, fractionDigits);
                amounts.set(accountId, (amounts.get(accountId) ?? 0) + amount);
            }
        }
        return amounts;
    }
}
