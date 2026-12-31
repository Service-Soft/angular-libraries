import { BookkeepingDayUtilities } from '@service-soft/ngx-bookkeeping/api';
import { describe, expect, test } from 'vitest';
import { PostingRuleRevenueAccountModel, PostingRuleSetModel, PostingRulesModel, VatAccountQuestionModel, VatCase, VatMethod, VatNumberRule } from 'zibri-contract';

import { ACCOUNT_IDS, FISCAL_YEAR_IDS, POSTING_RULE_SET_2026, POSTING_RULES, VAT_ACCOUNT_IDS, VAT_PAYMENT_ACCOUNTS, VAT_PURCHASE_ACCOUNTS, VAT_STATED_KINDS, VAT_UNCHARGED_KINDS } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryVatBooks } from './journal-entry-vat-books.model';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntryVatUtilities } from './journal-entry-vat.utilities';
import { JournalEntry } from './journal-entry.entity';

const OLD_TAX: string = 'output-tax-16';
const INPUT_TAX: string = 'input-tax-19';
const OTHER_REVENUE: string = 'revenue-19-other';

function day(value: string): Date {
    return new Date(`${value}T00:00:00.000Z`);
}

const RULES: PostingRulesModel = {
    ...POSTING_RULES,
    bankAccounts: [{ bankAccountId: 'bank-account', accountId: ACCOUNT_IDS.bank }],
    inputTaxAccounts: [{ rate: 19, accountId: INPUT_TAX }],
    revenueAccounts: [...POSTING_RULES.revenueAccounts, { categoryCode: 'S', rate: 19, accountId: OTHER_REVENUE }]
};

// the fiscal year before had another VAT account, and the one of today for another rate.
const RULE_SETS: PostingRuleSetModel[] = [
    { ...POSTING_RULE_SET_2026, rules: RULES },
    {
        ...POSTING_RULE_SET_2026,
        fiscalYearId: FISCAL_YEAR_IDS.year2025,
        validFrom: day('2025-01-01'),
        rules: {
            ...POSTING_RULES,
            receivablesAccountId: ACCOUNT_IDS.oldRent,
            outputTaxAccounts: [{ rate: 16, accountId: OLD_TAX }, { rate: 16, accountId: ACCOUNT_IDS.outputTax }]
        }
    }
];

const BOOKS: JournalEntryVatBooks = {
    methods: [{ method: VatMethod.INVOICED, validFrom: day('2026-01-01') }],
    ruleSets: RULE_SETS,
    purchaseAccounts: VAT_PURCHASE_ACCOUNTS,
    unchargedKinds: VAT_UNCHARGED_KINDS,
    statedKinds: VAT_STATED_KINDS,
    paymentAccounts: { questions: [], paidFromAccountIds: [], costAccountIds: [] }
};
const [SALES_QUESTION, QUESTION] = VAT_PAYMENT_ACCOUNTS.questions;
// books of an api that asks what the VAT of something bought or sold is
const ASKING_BOOKS: JournalEntryVatBooks = { ...BOOKS, paymentAccounts: VAT_PAYMENT_ACCOUNTS };
const BOOKS_BY_PAYMENTS: JournalEntryVatBooks = { ...BOOKS, methods: [{ method: VatMethod.RECEIVED, validFrom: day('2026-01-01') }] };

type Line = [accountId: string, debit: number | undefined, credit: number | undefined];

const today: Date = new Date();

function entryOf(lines: Line[], values: Partial<JournalEntry> = {}): Partial<JournalEntry> {
    return {
        currency: 'EUR',
        documentDate: today,
        postingDate: new Date(2026, 2, 10),
        vatBooks: BOOKS,
        lines: lines.map(([accountId, debit, credit]) => ({ accountId, debit, credit })),
        ...values
    };
}

const SALE: Line[] = [[ACCOUNT_IDS.receivables, 119, undefined], [ACCOUNT_IDS.revenue, undefined, 100], [ACCOUNT_IDS.outputTax, undefined, 19]];
const PAYMENT: Line[] = [[ACCOUNT_IDS.bank, 119, undefined], [ACCOUNT_IDS.receivables, undefined, 119]];
const PAID_SALE: Line[] = [[ACCOUNT_IDS.bank, 119, undefined], [ACCOUNT_IDS.revenue, undefined, 100], [ACCOUNT_IDS.outputTax, undefined, 19]];
const PURCHASE: Line[] = [[ACCOUNT_IDS.rent, 100, undefined], [INPUT_TAX, 19, undefined], ['payables', undefined, 119]];
const PAID_PURCHASE: Line[] = [[ACCOUNT_IDS.rent, 100, undefined], [INPUT_TAX, 19, undefined], [ACCOUNT_IDS.bank, undefined, 119]];
const { buyerVat, buyerInputTax, importVat } = VAT_ACCOUNT_IDS;
const SERVICE: Line[] = [
    [ACCOUNT_IDS.rent, 100, undefined],
    [buyerInputTax, 19, undefined],
    [buyerVat, undefined, 19],
    [ACCOUNT_IDS.bank, undefined, 100]
];
const RENT: Line[] = [[ACCOUNT_IDS.rent, 100, undefined], [ACCOUNT_IDS.bank, undefined, 100]];

// the same on the other side, like for a credit note
function takeBack(lines: Line[]): Line[] {
    return lines.map(([accountId, debit, credit]) => [accountId, credit, debit]);
}

// the day the VAT of the first record of an entry counts on
function getDay(entry: Partial<JournalEntry>): Date | 'WAITS' | 'BY_LAW' | undefined {
    const [record] = JournalEntryVatUtilities.resolveReading(entry)?.records ?? [];
    expect(record).toBeDefined();
    return record == undefined ? undefined : JournalEntryVatUtilities.resolveOwedOn(record, entry);
}

describe('JournalEntryVatUtilities', () => {
    test('takes the rules of the day, with the VAT accounts of the other days', () => {
        const rules: PostingRulesModel | undefined = JournalEntryVatUtilities.resolveRules(RULE_SETS, day('2026-03-10'));
        expect(rules?.receivablesAccountId).toBe(ACCOUNT_IDS.receivables);
        // the account of today holds what the rules of today say, not the 16 % of before
        expect(rules?.outputTaxAccounts).toEqual([{ rate: 19, accountId: ACCOUNT_IDS.outputTax }, { rate: 16, accountId: OLD_TAX }]);
        expect(JournalEntryVatUtilities.resolveRules(RULE_SETS, day('2025-12-31'))?.receivablesAccountId).toBe(ACCOUNT_IDS.oldRent);
        expect(JournalEntryVatUtilities.resolveRules(RULE_SETS, day('2024-12-31'))).toBeUndefined();
    });

    test('asks about VAT and revenue, not about anything else', () => {
        expect(JournalEntryVatUtilities.isAsked(entryOf(SALE))).toBe(true);
        expect(JournalEntryVatUtilities.isAsked(entryOf([[ACCOUNT_IDS.bank, 100, undefined], [ACCOUNT_IDS.revenue, undefined, 100]]))).toBe(true);
        expect(JournalEntryVatUtilities.isAsked(entryOf([[OLD_TAX, 16, undefined], [ACCOUNT_IDS.bank, undefined, 16]]))).toBe(true);
        expect(JournalEntryVatUtilities.isAsked(entryOf(RENT))).toBe(false);
        // revenue moved between accounts of the same rate
        expect(JournalEntryVatUtilities.isAsked(entryOf([[ACCOUNT_IDS.revenue, 100, undefined], [OTHER_REVENUE, undefined, 100]]))).toBe(false);
    });

    test('asks about the money a customer paid by payments only', () => {
        expect(JournalEntryVatUtilities.isAsked(entryOf(PAYMENT))).toBe(false);
        expect(JournalEntryVatUtilities.isAsked(entryOf(PAYMENT, { vatBooks: BOOKS_BY_PAYMENTS }))).toBe(true);
        // a claim that arises is no payment
        const claim: Line[] = [[ACCOUNT_IDS.receivables, 119, undefined], [ACCOUNT_IDS.bank, undefined, 119]];
        expect(JournalEntryVatUtilities.isAsked(entryOf(claim, { vatBooks: BOOKS_BY_PAYMENTS }))).toBe(false);
    });

    test('asks nothing without a VAT method, or before its first day unless the work was done since', () => {
        expect(JournalEntryVatUtilities.isAsked(entryOf(SALE, { vatBooks: undefined }))).toBe(false);
        expect(JournalEntryVatUtilities.isAsked(entryOf(SALE, { vatBooks: { ...BOOKS, methods: [] } }))).toBe(false);
        const before: Date = new Date(2025, 11, 20);
        expect(JournalEntryVatUtilities.isAsked(entryOf(SALE, { postingDate: before }))).toBe(false);
        expect(JournalEntryVatUtilities.isAsked(entryOf(SALE, { postingDate: before, performanceStart: before }))).toBe(false);
        expect(JournalEntryVatUtilities.isAsked(entryOf(SALE, {
            postingDate: before,
            performanceStart: before,
            performanceEnd: new Date(2026, 0, 5)
        }))).toBe(true);
    });

    test('asks a company that charges no VAT only where an entry books some, or the work was done while it did', () => {
        const vatBooks: JournalEntryVatBooks = {
            ...ASKING_BOOKS,
            methods: [
                { method: VatMethod.INVOICED, validFrom: day('2025-01-01'), before: VatMethod.NO_VAT },
                { method: VatMethod.NO_VAT, validFrom: day('2026-01-01') }
            ]
        };
        const revenue: Line[] = [[ACCOUNT_IDS.bank, 100, undefined], [ACCOUNT_IDS.revenue, undefined, 100]];
        expect(JournalEntryVatUtilities.isAsked(entryOf(revenue, { vatBooks }))).toBe(false);
        expect(JournalEntryVatUtilities.findOpenPurchase(entryOf(RENT, { vatBooks }))).toBeUndefined();
        expect(JournalEntryVatUtilities.isAsked(entryOf(SALE, { vatBooks }))).toBe(true);
        const performanceEnd: Date = new Date(2025, 11, 31);
        expect(JournalEntryVatUtilities.isAsked(entryOf(revenue, { vatBooks, performanceEnd }))).toBe(true);
        expect(JournalEntryVatUtilities.findOpenPurchase(entryOf(RENT, { vatBooks, performanceEnd }))).toBeDefined();
    });

    test('takes the VAT method of the day the work was done, and asks about payments of what was sold before a change', () => {
        const vatBooks: JournalEntryVatBooks = {
            ...BOOKS,
            methods: [
                { method: VatMethod.RECEIVED, validFrom: day('2025-01-01') },
                { method: VatMethod.INVOICED, validFrom: day('2026-01-01') }
            ]
        };
        expect(JournalEntryVatUtilities.isAsked(entryOf(PAYMENT, { vatBooks }))).toBe(true);
        expect(JournalEntryVatUtilities.resolveReading(entryOf(PAYMENT, { vatBooks }))?.obstacle?.kind).toBe('CUSTOMER_PAYMENT');
        const documentDate: Date = new Date(2026, 2, 10);
        expect(getDay(entryOf(SALE, { vatBooks, documentDate }))).toEqual(day('2026-03-10'));
        expect(getDay(entryOf(SALE, { vatBooks, documentDate, performanceEnd: new Date(2025, 11, 31) }))).toBe('WAITS');
    });

    test('counts what was sold without VAT in the month of the work, whatever the method', () => {
        const [toEu, alsoToEu, abroad]: string[] = ['revenue-to-eu', 'revenue-to-eu-other', 'revenue-abroad'];
        const revenueAccounts: PostingRuleRevenueAccountModel[] = [
            ...RULES.revenueAccounts,
            { categoryCode: 'AE', rate: 0, accountId: toEu, saleKind: 'SERVICE_TO_EU' },
            { categoryCode: 'AE', rate: 0, accountId: alsoToEu, saleKind: 'SERVICE_TO_EU' },
            { categoryCode: 'AE', rate: 0, accountId: abroad, saleKind: 'WORK_IN_EU' }
        ];
        const vatBooks: JournalEntryVatBooks = { ...BOOKS, ruleSets: [{ ...POSTING_RULE_SET_2026, rules: { ...RULES, revenueAccounts } }] };
        const billed: Line[] = [[ACCOUNT_IDS.receivables, 100, undefined], [toEu, undefined, 100]];
        const paid: Line[] = [[ACCOUNT_IDS.bank, 100, undefined], [toEu, undefined, 100]];
        const documentDate: Date = new Date(2026, 2, 10);
        const done: (year: number, month: number, date: number) => Partial<JournalEntry> = (year, month, date) => ({
            vatBooks,
            documentDate,
            performanceStart: new Date(2026, 0, 15),
            performanceEnd: new Date(year, month, date)
        });

        expect(getDay(entryOf(billed, { vatBooks, documentDate }))).toEqual(day('2026-03-10'));
        expect(getDay(entryOf(billed, done(2026, 3, 30)))).toEqual(day('2026-04-30'));
        const byPayments: JournalEntryVatBooks = { ...vatBooks, methods: BOOKS_BY_PAYMENTS.methods };
        expect(getDay(entryOf(billed, { ...done(2026, 3, 30), vatBooks: byPayments }))).toEqual(day('2026-04-30'));
        // paid after the work, in the month of it, and before that month, which the law decides
        expect(getDay(entryOf(paid, done(2026, 1, 28)))).toEqual(day('2026-02-28'));
        expect(getDay(entryOf(paid, done(2026, 2, 31)))).toEqual(day('2026-03-31'));
        expect(getDay(entryOf(paid, done(2026, 3, 30)))).toBe('BY_LAW');
        // what is taken back counts once that happens
        expect(getDay(entryOf(takeBack(billed), done(2026, 1, 28)))).toEqual(day('2026-03-10'));

        expect(JournalEntryVatUtilities.isAsked(entryOf([[toEu, 100, undefined], [alsoToEu, undefined, 100]], { vatBooks }))).toBe(false);
        expect(JournalEntryVatUtilities.isAsked(entryOf([[toEu, 100, undefined], [abroad, undefined, 100]], { vatBooks }))).toBe(true);
    });

    test('asks about a posted entry whatever its lines say', () => {
        expect(JournalEntryVatUtilities.isAsked(entryOf(RENT, { postedOn: today }))).toBe(true);
    });

    test('asks what the VAT of something bought is that is paid or owed', () => {
        const { rent, bank, receivables, revenue, outputTax } = ACCOUNT_IDS;
        const find: (lines: Line[], values?: Partial<JournalEntry>) => VatAccountQuestionModel | undefined = (lines, values) => {
            return JournalEntryVatUtilities.findOpenPurchase(entryOf(lines, { vatBooks: ASKING_BOOKS, ...values }))?.question;
        };
        expect(find(RENT)).toBe(QUESTION);
        // nothing else needs to be said, nor of a posted one
        expect(JournalEntryVatUtilities.isAsked(entryOf(RENT, { vatBooks: ASKING_BOOKS }))).toBe(false);
        expect(JournalEntryVatUtilities.isAsked(entryOf(RENT, { vatBooks: ASKING_BOOKS, postedOn: today }))).toBe(false);
        expect(find(RENT, { postedOn: today })).toBe(QUESTION);
        // the VAT of a sale says nothing about that of the fee kept of it
        const sale: Line[] = [[bank, 109, undefined], [rent, 10, undefined], [revenue, undefined, 100], [outputTax, undefined, 19]];
        expect(find(sale)).toBe(QUESTION);
        expect(JournalEntryVatUtilities.resolveRecords(entryOf(sale, { vatBooks: ASKING_BOOKS, vatOfPurchase: 'NONE' }))).toEqual([
            { case: VatCase.TAXED, rate: 19, net: '100.00', tax: '19.00', accountId: outputTax },
            { case: VatCase.NO_EFFECT }
        ]);

        // money received back, a cost moved elsewhere, and one booked and taken back
        expect(find(takeBack(RENT))).toBeUndefined();
        expect(find([[rent, 100, undefined], ['other-cost', undefined, 100]])).toBeUndefined();
        expect(find([[rent, undefined, 100], [rent, 100, undefined], ['payables', 50, undefined], [bank, undefined, 50]])).toBeUndefined();
        expect(find([[rent, undefined, 100], ['payables', 150, undefined], [bank, undefined, 50]])).toBeUndefined();
        expect(find([[rent, 100, undefined], [bank, 50, undefined], ['other-cost', undefined, 150]])).toBeUndefined();
        // a fee as high as what was sold takes nothing back
        expect(find([[bank, 1.9, undefined], [rent, 10, undefined], [revenue, undefined, 10], [outputTax, undefined, 1.9]])).toBe(QUESTION);
        // its VAT is booked with it
        expect(find(PURCHASE.map(([id, debit, credit]) => [id === 'payables' ? bank : id, debit, credit]))).toBeUndefined();
        expect(find(SERVICE)).toBeUndefined();
        // what a customer pays less, not with something else beside it
        expect(find([[rent, 20, undefined], [outputTax, 3.8, undefined], [receivables, undefined, 23.8]])).toBeUndefined();
        expect(find([[rent, 25, undefined], [outputTax, 3.8, undefined], [receivables, undefined, 28.8]], {
            vatSource: 'RECORDS',
            vatRecords: [{ case: VatCase.TAXED, rate: 19, net: -20, tax: -3.8, accountId: outputTax, due: 'ENTRY' }]
        })).toBe(QUESTION);
        // the lines are to be corrected first
        expect(find([[bank, 109, undefined], [rent, 10, undefined], [revenue, undefined, 119]])).toBeUndefined();
        // before the first method, unless the work was done since
        const before: Date = new Date(2025, 11, 20);
        expect(find(RENT, { postingDate: before })).toBeUndefined();
        expect(find(RENT, { postingDate: before, performanceStart: before, performanceEnd: new Date(2026, 0, 5) })).toBe(QUESTION);
        expect(find(RENT, { vatBooks: undefined })).toBeUndefined();
    });

    test('asks for the account that holds what is left of a purchase, or for all of them', () => {
        const { rent, bank } = ACCOUNT_IDS;
        const cleaning: string = 'cleaning';
        const vatBooks: JournalEntryVatBooks = {
            ...ASKING_BOOKS,
            paymentAccounts: {
                ...VAT_PAYMENT_ACCOUNTS,
                questions: VAT_PAYMENT_ACCOUNTS.questions.map(question => question.isOfSales ? question : { ...question, accountIds: [rent, cleaning] })
            }
        };
        const find: (lines: Line[]) => unknown = lines => JournalEntryVatUtilities.findOpenPurchase(entryOf(lines, { vatBooks }));
        // 19 % of 100.00 are 19.00, so the 30.00 are something else
        expect(find([[rent, 100, undefined], [cleaning, 30, undefined], [INPUT_TAX, 19, undefined], [bank, undefined, 149]]))
            .toEqual({ question: { ...QUESTION, accountIds: [rent, cleaning] }, accountIds: [cleaning], amount: 3000 });
        expect(find([[rent, 100, undefined], [cleaning, 30, undefined], [bank, undefined, 130]]))
            .toMatchObject({ accountIds: [rent, cleaning], amount: 13_000 });
    });

    test('asks what the VAT of something sold is on an account without a rate, and says the answer', () => {
        const { rent, bank, receivables, revenue, outputTax } = ACCOUNT_IDS;
        const { assetSales, discount } = VAT_ACCOUNT_IDS;
        const vatBooks: JournalEntryVatBooks = ASKING_BOOKS;
        const find: (lines: Line[], values?: Partial<JournalEntry>) => unknown = (lines, values) => {
            const { question, accountIds, amount } = JournalEntryVatUtilities.findOpenSale(entryOf(lines, { vatBooks, ...values })) ?? {};
            return question == undefined ? undefined : [question === SALES_QUESTION, accountIds, amount];
        };
        const machine: Line[] = [[bank, 500, undefined], [assetSales, undefined, 500]];
        expect(find(machine)).toEqual([true, [assetSales], 50_000]);
        // nothing else needs to be said, nor of a posted one
        expect(JournalEntryVatUtilities.isAsked(entryOf(machine, { vatBooks }))).toBe(false);
        expect(JournalEntryVatUtilities.isAsked(entryOf(machine, { vatBooks, postedOn: today }))).toBe(false);
        expect(find(machine, { postedOn: today })).toEqual([true, [assetSales], 50_000]);
        // what the staff get in kind, against a cost, and what a customer gets back
        expect(find([[rent, 50, undefined], [assetSales, undefined, 50]])).toEqual([true, [assetSales], 5000]);
        expect(find(takeBack(machine))).toEqual([true, [assetSales], -50_000]);
        // its VAT is booked with it, or the lines are to be corrected first
        expect(find([[bank, 595, undefined], [assetSales, undefined, 500], [outputTax, undefined, 95]])).toBeUndefined();
        expect(find([[bank, 619, undefined], [assetSales, undefined, 500], [revenue, undefined, 119]])).toBeUndefined();
        // before the first method, and in books that don't ask
        expect(find(machine, { postingDate: new Date(2025, 11, 20) })).toBeUndefined();
        expect(find(machine, { vatBooks: BOOKS })).toBeUndefined();

        const answer: (lines: Line[], values: Partial<JournalEntry>) => unknown = (lines, values) => {
            return JournalEntryVatUtilities.resolveRecords(entryOf(lines, { vatBooks, ...values }));
        };
        expect(answer(machine, {})).toEqual([]);
        expect(answer(machine, { vatOfSale: 'SOLD' })).toEqual([]);
        expect(answer(machine, { vatOfSale: 'NONE' })).toEqual([{ case: VatCase.NO_EFFECT }]);
        expect(answer(machine, { vatOfSale: 'SOLD_EXEMPT' })).toEqual([{ case: VatCase.EXEMPT, net: '500.00' }]);
        // the VAT of a sale says nothing about the discount beside it
        const withDiscount: Line[] = [[receivables, 109, undefined], [discount, 10, undefined], [revenue, undefined, 100], [outputTax, undefined, 19]];
        expect(find(withDiscount)).toEqual([true, [discount], -1000]);
        expect(answer(withDiscount, { vatOfSale: 'NONE' })).toEqual([
            { case: VatCase.TAXED, rate: 19, net: '100.00', tax: '19.00', accountId: outputTax },
            { case: VatCase.NO_EFFECT }
        ]);
        // whoever sold a machine for the company keeps a fee, which is asked about once it is something sold
        const withFee: Line[] = [[bank, 490, undefined], [rent, 10, undefined], [assetSales, undefined, 500]];
        const findFee: (lines: Line[], vatOfSale?: string) => unknown = (lines, vatOfSale) => {
            return JournalEntryVatUtilities.findOpenPurchase(entryOf(lines, { vatBooks, vatOfSale }))?.amount;
        };
        expect([undefined, 'NONE', 'SOLD', 'SOLD_EXEMPT'].map(name => findFee(withFee, name))).toEqual([undefined, undefined, undefined, 1000]);
        expect(findFee([[bank, 585, undefined], [rent, 10, undefined], [assetSales, undefined, 500], [outputTax, undefined, 95]])).toBe(1000);
        // what a customer pays less sells nothing: it is set aside, beside 5.00 of something else
        const setAside: Line[] = [[rent, 25, undefined], [outputTax, 3.8, undefined], ['expected-bills', undefined, 28.8]];
        const reduction: JournalEntryVatRecord = { case: VatCase.TAXED, rate: 19, net: -20, tax: -3.8, due: 'ENTRY' };
        expect(JournalEntryVatUtilities.findOpenPurchase(entryOf(setAside, { vatBooks, vatSource: 'RECORDS', vatRecords: [reduction] }))).toBeUndefined();
        expect(answer(withFee, { vatOfSale: 'NONE' })).toEqual([{ case: VatCase.NO_EFFECT }]);
        expect(answer(withFee, { vatOfSale: 'SOLD_EXEMPT', vatOfPurchase: 'NONE' })).toEqual([{ case: VatCase.EXEMPT, net: '500.00' }, { case: VatCase.NO_EFFECT }]);
    });

    test('asks about what a customer pays less, or never, of something with VAT', () => {
        const { bank, receivables, revenue } = ACCOUNT_IDS;
        const { discount } = VAT_ACCOUNT_IDS;
        const isAsked: (rules: Partial<PostingRulesModel>, lines: Line[]) => boolean = (changes, lines) => {
            const vatBooks: JournalEntryVatBooks = { ...ASKING_BOOKS, ruleSets: [{ ...POSTING_RULE_SET_2026, rules: { ...RULES, ...changes } }] };
            return JournalEntryVatUtilities.isAsked(entryOf(lines, { vatBooks }));
        };
        const less: Line[] = [[discount, 10, undefined], [receivables, undefined, 10]];
        for (const key of ['paymentDifferenceAccounts', 'badDebtAccounts'] as const) {
            expect(isAsked({ [key]: [{ rate: 19, accountId: discount }] }, less)).toBe(true);
            expect(isAsked({ [key]: [{ rate: 0, accountId: discount }] }, less)).toBe(false);
        }
        // one account may be for both, and moving it to the revenue changes nothing
        const both: Partial<PostingRulesModel> = {
            paymentDifferenceAccounts: [{ rate: 19, accountId: discount }],
            badDebtAccounts: [{ rate: 19, accountId: discount }]
        };
        expect(isAsked(both, [[discount, 10, undefined], [revenue, undefined, 10]])).toBe(false);
        expect(isAsked(both, [[discount, 10, undefined], [bank, 1, undefined], [revenue, undefined, 11]])).toBe(true);
    });

    test.each<[string, JournalEntryVatRecord, boolean]>([
        ['nothing changes the VAT', { case: VatCase.NO_EFFECT }, false],
        ['it is something bought, without an amount yet', { case: VatCase.INPUT_TAX }, false],
        ['it is something bought', { case: VatCase.INPUT_TAX, rate: 19, net: 10, tax: 1.9 }, false],
        ['it is something bought for less', { case: VatCase.INPUT_TAX, rate: 19, net: 5, tax: 0.95 }, true],
        ['the company owes the VAT of something bought', { case: 'BUYER_VAT' }, false],
        ['nothing yet', { due: 'ENTRY' }, false],
        ['it is something sold', { case: VatCase.TAXED, rate: 19, net: 100, tax: 19 }, true]
    ])('asks for what the user describes unless that says it: %s', (_, record, isAsked) => {
        const { rent, bank, revenue, outputTax } = ACCOUNT_IDS;
        const lines: Line[] = [[bank, 109, undefined], [rent, 10, undefined], [revenue, undefined, 100], [outputTax, undefined, 19]];
        const entry: Partial<JournalEntry> = entryOf(lines, { vatBooks: ASKING_BOOKS, vatSource: 'RECORDS', vatRecords: [record] });
        expect(JournalEntryVatUtilities.findOpenPurchase(entry) != undefined).toBe(isAsked);
    });

    test('asks for the VAT ID of a customer abroad, and for what was sold exempt, by the accounts of the lines', () => {
        const { receivables, bank, assetSales } = { ...ACCOUNT_IDS, ...VAT_ACCOUNT_IDS };
        const [service, goods, outside, rented] = ['revenue-service', 'revenue-goods', 'revenue-outside', 'revenue-rent'];
        const vatBooks: JournalEntryVatBooks = {
            ...ASKING_BOOKS,
            ruleSets: RULE_SETS.map(ruleSet => ({
                ...ruleSet,
                rules: {
                    ...ruleSet.rules,
                    revenueAccounts: [
                        ...ruleSet.rules.revenueAccounts,
                        { categoryCode: 'AE', rate: 0, accountId: service, saleKind: 'SERVICE_TO_EU' },
                        { categoryCode: 'K', rate: 0, accountId: goods, saleKind: 'GOODS_TO_EU' },
                        { categoryCode: 'O', rate: 0, accountId: outside, saleKind: 'OUTSIDE_EU' },
                        { categoryCode: 'E', rate: 0, accountId: rented }
                    ]
                }
            }))
        };
        const sell: (accountIds: string[], values?: Partial<JournalEntry>) => Partial<JournalEntry> = (accountIds, values) => entryOf([
            [receivables, 100 * accountIds.length, undefined],
            ...accountIds.map((id): Line => [id, undefined, 100])
        ], { vatBooks, ...values });
        const findRule: (entry: Partial<JournalEntry>) => VatNumberRule | undefined = entry => JournalEntryVatUtilities.findVatNumberRule(entry);
        const nameStated: (entry: Partial<JournalEntry>) => string[] = entry => JournalEntryVatUtilities.resolveStatedKinds(entry).map(({ name }) => name);
        expect(findRule(sell([service]))).toBe(VatNumberRule.EVIDENCE);
        expect(findRule(sell([goods]))).toBe(VatNumberRule.CONDITION);
        expect(findRule(sell([service, goods]))).toBe(VatNumberRule.CONDITION);
        expect(findRule(sell([outside, service]))).toBe(VatNumberRule.EVIDENCE);
        expect(findRule(sell([outside]))).toBeUndefined();
        expect(findRule(sell([rented]))).toBeUndefined();
        expect(nameStated(sell([rented]))).toEqual(['EXEMPT_RENT', 'EXEMPT_SERVICE']);
        expect(nameStated(sell([service]))).toEqual([]);
        expect(nameStated(entryOf(SALE, { vatBooks }))).toEqual([]);
        // the records ask for it themselves
        const described: Partial<JournalEntry> = { vatSource: 'RECORDS', vatRecords: [{ case: VatCase.NO_EFFECT }] };
        expect([findRule(sell([goods], described)), nameStated(sell([rented], described))]).toEqual([undefined, []]);
        // the VAT the lines lack comes first
        const wrong: Line[] = [[bank, 319, undefined], [goods, undefined, 100], [rented, undefined, 100], [ACCOUNT_IDS.revenue, undefined, 119]];
        expect([findRule(entryOf(wrong, { vatBooks })), nameStated(entryOf(wrong, { vatBooks }))]).toEqual([undefined, []]);

        const said: Partial<JournalEntry> = { vatCustomerNumber: 'ATU12345678', vatStatedKind: 'EXEMPT_RENT' };
        const all: Partial<JournalEntry> = sell([service, outside, rented], said);
        expect(JournalEntryVatUtilities.resolveRecords(all)).toEqual(expect.arrayContaining([
            { case: VatCase.UNCHARGED, kind: 'SERVICE_TO_EU', vatNumber: 'ATU12345678', net: '100.00' },
            { case: VatCase.UNCHARGED, kind: 'OUTSIDE_EU', net: '100.00' },
            { case: VatCase.EXEMPT, saleKind: 'EXEMPT_RENT', net: '100.00' }
        ]));
        // both stay when the user goes on by describing it
        expect(JournalEntryVatUtilities.resolveSourceChange({ ...all, vatSource: 'RECORDS' }).vatRecords).toEqual(expect.arrayContaining([
            { case: VatCase.UNCHARGED, saleKind: 'SERVICE_TO_EU', vatNumber: 'ATU12345678', net: 100, due: 'ENTRY' },
            { case: VatCase.EXEMPT, statedKind: 'EXEMPT_RENT', net: 100, due: 'ENTRY' }
        ]));

        // something sold on another account that the user says is exempt, also while the VAT of the rest is described
        const machine: Partial<JournalEntry> = entryOf([[bank, 500, undefined], [assetSales, undefined, 500]], { vatBooks, vatStatedKind: 'EXEMPT_SERVICE' });
        expect(nameStated({ ...machine, vatOfSale: 'NONE' })).toEqual([]);
        expect(nameStated({ ...machine, vatOfSale: 'SOLD_EXEMPT' })).toEqual(['EXEMPT_RENT', 'EXEMPT_SERVICE']);
        expect(JournalEntryVatUtilities.resolveRecords({ ...machine, vatOfSale: 'SOLD_EXEMPT' }))
            .toEqual([{ case: VatCase.EXEMPT, saleKind: 'EXEMPT_SERVICE', net: '500.00' }]);
    });

    test('takes the VAT from the lines, unless the user describes it', () => {
        const record: object = { case: VatCase.TAXED, rate: 19, net: '100.00', tax: '19.00', accountId: ACCOUNT_IDS.outputTax };
        expect(JournalEntryVatUtilities.resolveRecords(entryOf(SALE))).toEqual([record]);
        const described: Partial<JournalEntry> = entryOf(SALE, { vatSource: 'RECORDS', vatRecords: [{ case: VatCase.NO_EFFECT }] });
        expect(JournalEntryVatUtilities.resolveRecords(described)).toEqual([{ case: VatCase.NO_EFFECT }]);
        // what is left over of lines that need to say nothing any more
        expect(JournalEntryVatUtilities.resolveRecords(entryOf(RENT, { vatSource: 'RECORDS', vatRecords: [{ case: VatCase.NO_EFFECT }] }))).toEqual([]);
    });

    test('starts what the user describes with what the lines say, or with a row to fill in', () => {
        const { vatAccounts, vatRecords } = JournalEntryVatUtilities.resolveSourceChange(entryOf(SALE, { vatSource: 'RECORDS' }));
        expect(vatAccounts?.map(({ accountId }) => accountId))
            .toEqual([ACCOUNT_IDS.outputTax, OLD_TAX, INPUT_TAX, buyerVat, buyerInputTax, importVat]);
        expect(vatRecords).toEqual([{ case: VatCase.TAXED, rate: 19, net: 100, tax: 19, accountId: ACCOUNT_IDS.outputTax, due: 'ENTRY' }]);
        const payment: Partial<JournalEntry> = entryOf(PAYMENT, { vatBooks: BOOKS_BY_PAYMENTS, vatSource: 'RECORDS' });
        expect(JournalEntryVatUtilities.resolveSourceChange(payment).vatRecords).toEqual([{ due: 'ENTRY' }]);
        expect(JournalEntryVatUtilities.resolveSourceChange(entryOf(SALE, { vatSource: 'LINES' }))).toEqual({});
    });

    test('lets VAT wait on the account of what is owed only for a posted entry, once the rules of its day name one for that', () => {
        const waitingTax: string = 'output-tax-waiting';
        const [current, before] = RULE_SETS;
        const waiting: PostingRulesModel['outputTaxNotDueAccounts'] = [{ rate: 19, accountId: waitingTax }];
        const mayWait: (ruleSets: (PostingRuleSetModel | undefined)[], values?: Partial<JournalEntry>) => boolean | undefined = (ruleSets, values) => {
            const vatBooks: JournalEntryVatBooks = { ...BOOKS, ruleSets: ruleSets.filter(ruleSet => ruleSet != undefined) };
            return JournalEntryVatUtilities.resolveSourceChange(entryOf(SALE, { vatSource: 'RECORDS', vatBooks, ...values })).vatAccounts
                ?.find(({ accountId }) => accountId === ACCOUNT_IDS.outputTax)?.mayWait;
        };
        const withWaiting: (ruleSet: PostingRuleSetModel | undefined) => PostingRuleSetModel | undefined
            = ruleSet => ruleSet == undefined ? undefined : { ...ruleSet, rules: { ...ruleSet.rules, outputTaxNotDueAccounts: waiting } };
        expect(mayWait([withWaiting(current), before])).toBe(false);
        expect(mayWait([withWaiting(current), before], { postedOn: today })).toBe(true);
        // an account only the rules of the year before name
        expect(mayWait([current, withWaiting(before)])).toBe(true);
    });

    test('asks nothing about balances from before the books, but about what is bought on their first day', () => {
        const { rent, bank, capital, receivables } = ACCOUNT_IDS;
        const machine: string = 'machine';
        const vatBooks: JournalEntryVatBooks = {
            ...BOOKS,
            paymentAccounts: {
                ...VAT_PAYMENT_ACCOUNTS,
                questions: VAT_PAYMENT_ACCOUNTS.questions.map(question => ({ ...question, accountIds: [rent, machine] }))
            }
        };
        const isAsked: (lines: Line[], postingDate: Date) => boolean
            = (lines, postingDate) => JournalEntryVatUtilities.findOpenPurchase(entryOf(lines, { vatBooks, postingDate })) != undefined;
        const firstDay: Date = new Date(2026, 0, 1);
        const balances: Line[] = [[machine, 900, undefined], [bank, undefined, 200], [capital, undefined, 700]];
        expect(isAsked(balances, firstDay)).toBe(false);
        expect(isAsked(balances, new Date(2026, 0, 2))).toBe(true);
        for (const paidFrom of [bank, receivables]) {
            expect(isAsked([[machine, 900, undefined], [paidFrom, undefined, 900]], firstDay)).toBe(true);
        }
        // a cost is no balance, whoever paid it
        expect(isAsked([[rent, 900, undefined], [bank, undefined, 200], [capital, undefined, 700]], firstDay)).toBe(true);
    });

    test('corrects the lines, not those of a posted entry', () => {
        const gross: Line[] = [[ACCOUNT_IDS.bank, 119, undefined], [ACCOUNT_IDS.revenue, undefined, 119]];
        expect(JournalEntryVatUtilities.resolveReading(entryOf(gross))?.obstacle).toBeDefined();
        const change: Partial<JournalEntry> = JournalEntryVatUtilities.resolveSourceChange(entryOf(gross, { vatSource: 'FIXED_LINES' }));
        expect(change).toMatchObject({
            vatSource: 'LINES',
            lines: [{ accountId: ACCOUNT_IDS.bank, debit: 119 }, { accountId: ACCOUNT_IDS.revenue, credit: 100 }, { accountId: ACCOUNT_IDS.outputTax, credit: 19 }]
        });
        expect(JournalEntryVatUtilities.resolveReading(entryOf([], { lines: change.lines }))?.obstacle).toBeUndefined();
        expect(JournalEntryVatUtilities.resolveFix(entryOf(gross, { postedOn: today }))).toBeUndefined();
    });

    test('asks when a document of another month was received, and by that day counts the VAT of a purchase', () => {
        const documentDate: Date = new Date(2026, 2, 10);
        const purchase: Partial<JournalEntry> = entryOf(PURCHASE, { documentDate, postedOn: documentDate });
        expect(JournalEntryVatUtilities.isReceivedOnAsked(purchase)).toBe(false);
        expect(JournalEntryVatUtilities.resolveRecords(purchase)[0]).not.toHaveProperty('owedOn');

        const later: Partial<JournalEntry> = { ...purchase, postedOn: new Date(2026, 3, 2) };
        expect(JournalEntryVatUtilities.isReceivedOnAsked(later)).toBe(true);
        expect(getDay(later)).toBeUndefined();
        const received: Partial<JournalEntry> = { ...later, vatReceivedOn: new Date(2026, 3, 1) };
        expect(JournalEntryVatUtilities.resolveRecords(received)).toMatchObject([{ case: VatCase.INPUT_TAX, owedOn: day('2026-04-01') }]);
        // work that is done later is deducted later, § 15 (1) no. 1 UStG
        const performed: Partial<JournalEntry> = { ...received, performanceStart: documentDate, performanceEnd: new Date(2026, 5, 30) };
        expect(JournalEntryVatUtilities.resolveRecords(performed)).toMatchObject([{ owedOn: day('2026-06-30') }]);
        // unless it is paid already
        expect(JournalEntryVatUtilities.resolveRecords({ ...performed, lines: entryOf(PAID_PURCHASE).lines })).toMatchObject([{ owedOn: day('2026-04-01') }]);
        // what is taken back beside it counts by the document
        const back: JournalEntryVatRecord = { case: VatCase.INPUT_TAX, net: -100, tax: -19, accountId: INPUT_TAX, due: 'ENTRY' };
        expect(JournalEntryVatUtilities.resolveOwedOn(back, received)).toEqual(day('2026-03-10'));
        // nor for a sale, or while the user describes the VAT
        expect(JournalEntryVatUtilities.isReceivedOnAsked({ ...later, lines: entryOf(SALE).lines })).toBe(false);
        expect(JournalEntryVatUtilities.isReceivedOnAsked({ ...later, vatSource: 'RECORDS' })).toBe(false);
    });

    test('asks why VAT is taken back where no account says it', () => {
        const lines: Line[] = [[ACCOUNT_IDS.rent, 20, undefined], [ACCOUNT_IDS.outputTax, 3.8, undefined], [ACCOUNT_IDS.receivables, undefined, 23.8]];
        expect(JournalEntryVatUtilities.isReasonAsked(entryOf(lines))).toBe(true);
        expect(JournalEntryVatUtilities.isReasonAsked(entryOf(SALE))).toBe(false);
        expect(JournalEntryVatUtilities.resolveRecords(entryOf(lines, { vatReason: 'UNPAID' }))).toMatchObject([{ net: '-20.00', writtenOff: true }]);
        expect(JournalEntryVatUtilities.resolveRecords(entryOf(lines, { vatReason: 'CHANGED' }))[0]).not.toHaveProperty('writtenOff', true);
    });

    test('asks what was bought and when it was done, for VAT the company owes itself', () => {
        const service: Partial<JournalEntry> = entryOf(SERVICE);
        expect(JournalEntryVatUtilities.resolvePurchaseKinds(service)).toHaveLength(3);
        expect(JournalEntryVatUtilities.isPerformanceAsked(service)).toBe(true);
        expect(JournalEntryVatUtilities.isReceivedOnAsked({ ...service, documentDate: new Date(2025, 0, 10) })).toBe(false);
        const said: Partial<JournalEntry> = { ...service, vatPurchaseKind: 'EU_SERVICE', performanceStart: new Date(2026, 1, 28) };
        const amounts: object = { kind: 'EU_SERVICE', rate: 19, net: '100.00', tax: '19.00' };
        expect(JournalEntryVatUtilities.findPurchaseKind(said)?.displayName).toBe('A service from another EU country, § 13b (1) UStG');
        // the api works out the day by the law
        expect(JournalEntryVatUtilities.resolveRecords(said)).toEqual([
            { ...amounts, case: VatCase.INPUT_TAX, accountId: buyerInputTax },
            { ...amounts, case: VatCase.TAXED, accountId: buyerVat }
        ]);
        // what is taken back counts once the price changed, whenever the work was done, and is no debt written off
        const back: Partial<JournalEntry> = entryOf(takeBack(SERVICE), { vatPurchaseKind: 'EU_SERVICE', vatReason: 'UNPAID' });
        expect(JournalEntryVatUtilities.isPerformanceAsked(back)).toBe(false);
        expect(JournalEntryVatUtilities.isReasonAsked(back)).toBe(false);
        expect(JournalEntryVatUtilities.resolveRecords(back)).toMatchObject([{ net: '-100.00', tax: '-19.00' }, { net: '-100.00', tax: '-19.00' }]);
        expect(JournalEntryVatUtilities.resolveRecords(back)[0]).not.toHaveProperty('writtenOff');
        // nothing about a purchase whose VAT the supplier bills
        expect(JournalEntryVatUtilities.isPerformanceAsked(entryOf(PURCHASE))).toBe(false);
        expect(JournalEntryVatUtilities.resolvePurchaseKinds(entryOf(PURCHASE))).toEqual([]);
    });

    test('asks for the day such VAT counts on where a posted entry doesn\'t say when the work was done', () => {
        const posted: Partial<JournalEntry> = entryOf(SERVICE, { postedOn: today, vatPurchaseKind: 'EU_SERVICE' });
        expect(JournalEntryVatUtilities.isPerformanceAsked(posted)).toBe(false);
        expect(JournalEntryVatUtilities.isOwedOnAsked(posted)).toBe(true);
        expect(JournalEntryVatUtilities.resolveRecords({ ...posted, vatOwedOn: new Date(2026, 1, 28) }))
            .toMatchObject([{ owedOn: day('2026-02-28') }, { owedOn: day('2026-02-28') }]);
        expect(JournalEntryVatUtilities.isOwedOnAsked({ ...posted, performanceStart: today })).toBe(false);
        expect(JournalEntryVatUtilities.isOwedOnAsked({ ...posted, performanceEnd: today })).toBe(false);
        expect(JournalEntryVatUtilities.isOwedOnAsked({ ...posted, lines: entryOf(PURCHASE).lines })).toBe(false);
        expect(JournalEntryVatUtilities.isOwedOnAsked({ ...posted, vatSource: 'RECORDS' })).toBe(false);
        expect(JournalEntryVatUtilities.isOwedOnAsked({ ...posted, postedOn: undefined })).toBe(false);
    });

    test('asks when the work was done for what the user describes, unless a day is named', () => {
        const described: Partial<JournalEntry> = entryOf(SERVICE, { vatSource: 'RECORDS', vatRecords: [{ case: 'BUYER_VAT', net: 100, tax: 19, due: 'ENTRY' }] });
        expect(JournalEntryVatUtilities.isPerformanceAsked(described)).toBe(true);
        expect(JournalEntryVatUtilities.resolvePurchaseKinds(described)).toEqual([]);
        for (const change of [{ due: 'DAY' }, { net: -100 }, { tax: -19 }, { case: VatCase.TAXED }] satisfies Partial<JournalEntryVatRecord>[]) {
            const vatRecords: JournalEntryVatRecord[] = [{ case: 'BUYER_VAT', net: 100, tax: 19, due: 'ENTRY', ...change }];
            expect(JournalEntryVatUtilities.isPerformanceAsked({ ...described, vatRecords })).toBe(false);
        }
    });

    // the same days as in the spec of the api
    test.each<[string, VatMethod, Line[], string | undefined, string]>([
        // by invoices for the day the work was done, or the one the money came in before it, § 13 (1) no. 1 a UStG
        ['a sale billed later', VatMethod.INVOICED, SALE, '2026-01-31', '2026-01-31'],
        ['a sale billed earlier', VatMethod.INVOICED, SALE, '2026-12-31', '2026-12-31'],
        ['a sale of a day', VatMethod.INVOICED, SALE, undefined, '2026-03-10'],
        ['a sale paid later', VatMethod.INVOICED, PAID_SALE, '2026-01-31', '2026-01-31'],
        ['a sale paid earlier', VatMethod.INVOICED, PAID_SALE, '2026-12-31', '2026-03-10'],
        // by payments for the day the money came in, § 13 (1) no. 1 b UStG
        ['a sale paid later', VatMethod.RECEIVED, PAID_SALE, '2026-01-31', '2026-03-10'],
        ['a sale paid earlier', VatMethod.RECEIVED, PAID_SALE, '2026-12-31', '2026-03-10'],
        ['a sale nobody paid', VatMethod.RECEIVED, SALE, '2026-01-31', 'WAITS'],
        // for the day the work is done and the invoice is there, or it was paid, § 15 (1) no. 1 UStG, whatever the method
        ['a purchase billed later', VatMethod.INVOICED, PURCHASE, '2026-01-31', '2026-03-10'],
        ['a purchase billed earlier', VatMethod.RECEIVED, PURCHASE, '2026-12-31', '2026-12-31'],
        ['a purchase paid earlier', VatMethod.INVOICED, PAID_PURCHASE, '2026-12-31', '2026-03-10'],
        // what is taken back for the day the price changed, § 17 (1) sentence 8 UStG
        ['a sale taken back', VatMethod.INVOICED, takeBack(SALE), '2026-01-31', '2026-03-10'],
        ['a sale taken back before it is done', VatMethod.INVOICED, takeBack(SALE), '2026-12-31', '2026-12-31'],
        ['a sale taken back nobody paid', VatMethod.RECEIVED, takeBack(SALE), '2026-01-31', 'WAITS'],
        ['a purchase taken back', VatMethod.INVOICED, takeBack(PURCHASE), '2026-01-31', '2026-03-10'],
        ['a service taken back whose VAT the company owed', VatMethod.INVOICED, takeBack(SERVICE), '2026-01-31', '2026-03-10'],
        ['the same by payments', VatMethod.RECEIVED, takeBack(SERVICE).map(([id, debit, credit]) => [
            id === ACCOUNT_IDS.bank ? ACCOUNT_IDS.receivables : id,
            debit,
            credit
        ]), '2026-12-31', '2026-12-31']
    ])('counts the VAT of %s, %s, on its day', (_, method, lines, performedOn, expected) => {
        const documentDate: Date = new Date(2026, 2, 10);
        const performanceStart: Date | undefined = performedOn == undefined ? undefined : BookkeepingDayUtilities.resolveLocalDate(day(performedOn));
        const entry: Partial<JournalEntry> = entryOf(lines, {
            documentDate,
            postedOn: documentDate,
            performanceStart,
            vatBooks: method === VatMethod.RECEIVED ? BOOKS_BY_PAYMENTS : BOOKS
        });
        expect(getDay(entry)).toEqual(expected === 'WAITS' ? expected : day(expected));
    });
});