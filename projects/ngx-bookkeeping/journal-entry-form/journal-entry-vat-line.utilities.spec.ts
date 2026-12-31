import { describe, expect, test } from 'vitest';
import { PostingRulesModel, VatCase, VatMethod, VatPurchaseAccountDetailsModel } from 'zibri-contract';

import { ACCOUNT_IDS, POSTING_RULES, VAT_ACCOUNT_IDS, VAT_PURCHASE_ACCOUNTS } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryLine } from './journal-entry-line.model';
import { JournalEntryVatFix } from './journal-entry-vat-fix.model';
import { JournalEntryVatLineContext } from './journal-entry-vat-line-context.model';
import { JournalEntryVatLineUtilities } from './journal-entry-vat-line.utilities';
import { JournalEntryVatObstacle, JournalEntryVatReading } from './journal-entry-vat-reading.model';

const REDUCED_REVENUE: string = 'revenue-7';
const REDUCED_TAX: string = 'output-tax-7';
const EXEMPT_REVENUE: string = 'revenue-exempt';
const EXPORT_REVENUE: string = 'revenue-0';
const INPUT_TAX: string = 'input-tax-19';
const REDUCED_INPUT_TAX: string = 'input-tax-7';
const OTHER_INPUT_TAX: string = 'input-tax-19-other';
const WAITING_TAX: string = 'output-tax-waiting';
const SETTLEMENT: string = 'vat-settlement';
const BAD_DEBTS: string = 'bad-debts-19';
const DISCOUNT: string = 'discount-19';
const { buyerVat: BUYER_VAT, buyerInputTax: BUYER_INPUT_TAX, importVat: IMPORT_VAT } = VAT_ACCOUNT_IDS;
const GOODS_VAT: string = 'goods-vat-19';
const GOODS_INPUT_TAX: string = 'goods-input-tax-19';
const { receivables: CLAIM, bank: BANK, revenue: REVENUE, outputTax: TAX, rent: RENT, oldRent: OTHER } = ACCOUNT_IDS;

// the posting rules of books with VAT of two rates, with revenue without it, and with VAT that waits for the payment.
const RULES: PostingRulesModel = {
    ...POSTING_RULES,
    revenueAccounts: [
        ...POSTING_RULES.revenueAccounts,
        { categoryCode: 'S', rate: 7, accountId: REDUCED_REVENUE },
        { categoryCode: 'E', rate: 0, accountId: EXEMPT_REVENUE },
        { categoryCode: 'Z', rate: 0, accountId: EXPORT_REVENUE }
    ],
    outputTaxAccounts: [...POSTING_RULES.outputTaxAccounts, { rate: 7, accountId: REDUCED_TAX }],
    outputTaxNotDueAccounts: [{ rate: 19, accountId: WAITING_TAX }, { rate: 7, accountId: WAITING_TAX }],
    inputTaxAccounts: [{ rate: 19, accountId: INPUT_TAX }, { rate: 19, accountId: OTHER_INPUT_TAX }, { rate: 7, accountId: REDUCED_INPUT_TAX }],
    badDebtAccounts: [{ rate: 19, accountId: BAD_DEBTS }],
    vatSettlementAccountIds: [SETTLEMENT],
    bankAccounts: [{ bankAccountId: 'bank-account', accountId: BANK }]
};

// the same with what a customer is let off, and with accounts that hold more than one kind of VAT.
const WIDE_RULES: PostingRulesModel = {
    ...RULES,
    inputTaxAccounts: [
        ...RULES.inputTaxAccounts,
        { rate: 19, accountId: 'input-tax-of-both' },
        { rate: 7, accountId: 'input-tax-of-both' },
        { rate: 19, accountId: 'mixed-tax' }
    ],
    outputTaxAccounts: [...RULES.outputTaxAccounts, { rate: 19, accountId: 'mixed-tax' }],
    paymentDifferenceAccounts: [{ rate: 19, accountId: DISCOUNT }]
};

// the accounts of what was bought without a supplier who bills its VAT, also of goods from the EU and of a second rate.
const PURCHASE_ACCOUNTS: VatPurchaseAccountDetailsModel[] = [
    ...VAT_PURCHASE_ACCOUNTS,
    ...[[GOODS_VAT, VatCase.TAXED], [GOODS_INPUT_TAX, VatCase.INPUT_TAX]].map(([accountId = '', held]) => ({
        accountId,
        case: held === VatCase.TAXED ? VatCase.TAXED : VatCase.INPUT_TAX,
        rate: 19,
        kinds: [{ name: 'EU_GOODS', displayName: 'Goods from another EU country', dayDescription: 'Counts in the month of the invoice.' }]
    })),
    { accountId: 'buyer-vat-7', case: VatCase.TAXED, rate: 7, kinds: VAT_PURCHASE_ACCOUNTS[0]?.kinds ?? [] },
    { accountId: 'buyer-vat-of-both', case: VatCase.TAXED, rate: 7, kinds: VAT_PURCHASE_ACCOUNTS[0]?.kinds ?? [] },
    { accountId: 'buyer-vat-of-both', case: VatCase.TAXED, rate: 19, kinds: VAT_PURCHASE_ACCOUNTS[0]?.kinds ?? [] },
    { accountId: 'buyer-input-tax-7', case: VatCase.INPUT_TAX, rate: 7, kinds: VAT_PURCHASE_ACCOUNTS[0]?.kinds ?? [] }
];

function contextOf(method: VatMethod, rules: PostingRulesModel = RULES, purchaseKind?: string): JournalEntryVatLineContext {
    return {
        rules,
        purchaseAccounts: PURCHASE_ACCOUNTS,
        method,
        isPaymentTaxed: method === VatMethod.RECEIVED,
        fractionDigits: 2,
        purchaseKind
    };
}

// debit above zero, credit below, as an entry balances to zero.
type Line = [accountId: string, amount: number];

type Named = [kind: VatCase, rate: number | undefined, net: number | undefined, tax: number | undefined, accountId: string | undefined];

const { TAXED, INPUT_TAX: BOUGHT, TRANSFER, EXEMPT } = VatCase;

function linesOf(lines: Line[]): JournalEntryLine[] {
    return lines.map(([accountId, amount]) => amount < 0 ? { accountId, credit: -amount } : { accountId, debit: amount });
}

function read(lines: Line[], method: VatMethod = VatMethod.INVOICED, rules: PostingRulesModel = RULES): JournalEntryVatReading {
    return JournalEntryVatLineUtilities.resolveReading(linesOf(lines), contextOf(method, rules));
}

function recordsOf({ records }: JournalEntryVatReading): unknown[] {
    return records.map(({ case: kind, rate, net, tax, accountId }) => [kind, rate, net, tax, accountId]);
}

function fix(lines: Line[], method: VatMethod = VatMethod.INVOICED): JournalEntryVatFix | undefined {
    const obstacle: JournalEntryVatObstacle = read(lines, method).obstacle ?? { kind: 'UNCLEAR' };
    return JournalEntryVatLineUtilities.resolveFix(linesOf(lines), obstacle, contextOf(method));
}

describe('JournalEntryVatLineUtilities', () => {
    // the same cases as in the spec of the api, whose records of an entry these are
    test.each<[string, Line[], Named[]]>([
        // 19 % of 200.00 are 38.00, and 7 % of 50.00 are 3.50
        [
            'a sale of two rates',
            [[BANK, 291.5], [REVENUE, -200], [TAX, -38], [REDUCED_REVENUE, -50], [REDUCED_TAX, -3.5]],
            [[TAXED, 19, 200, 38, TAX], [TAXED, 7, 50, 3.5, REDUCED_TAX]]
        ],
        // 1,190.00 less a discount of 2 %, 23.80, of which 3.80 are VAT
        ['a sale paid with a discount', [[BANK, 1166.2], [DISCOUNT, 20], [REVENUE, -1000], [TAX, -186.2]], [[TAXED, 19, 980, 186.2, TAX]]],
        // 19 % of 150.00 are 28.50
        ['a sale with something else sold beside it', [[BANK, 178.5], [REVENUE, -100], [OTHER, -50], [TAX, -28.5]], [[TAXED, 19, 150, 28.5, TAX]]],
        ['revenue taken back', [[REVENUE, 100], [TAX, 19], [CLAIM, -119]], [[TAXED, 19, -100, -19, TAX]]],
        // 19 % of 0.03 are 0.0057
        ['a cent', [[OTHER, 0.04], [REVENUE, -0.03], [TAX, -0.01]], [[TAXED, 19, 0.03, 0.01, TAX]]],
        [
            'a purchase of two kinds, with one free of VAT beside it',
            [[RENT, 100], [OTHER, 50], [INPUT_TAX, 19], [REDUCED_INPUT_TAX, 3.5], ['fees', 10], ['payables', -182.5]],
            [[BOUGHT, 19, 100, 19, INPUT_TAX], [BOUGHT, 7, 50, 3.5, REDUCED_INPUT_TAX]]
        ],
        ['a purchase on two accounts', [[RENT, 100], [OTHER, 50], [INPUT_TAX, 28.5], [BANK, -178.5]], [[BOUGHT, 19, 150, 28.5, INPUT_TAX]]],
        [
            'a payment to the tax office',
            [[TAX, 50], [INPUT_TAX, -19], [BANK, -31]],
            [[TRANSFER, undefined, undefined, -50, TAX], [TRANSFER, undefined, undefined, -19, INPUT_TAX]]
        ],
        ['VAT moved to its settlement', [[TAX, 190], [SETTLEMENT, -190]], [[TRANSFER, undefined, undefined, -190, TAX]]],
        [
            'revenue without VAT',
            [[CLAIM, 750], [EXEMPT_REVENUE, -500], [EXPORT_REVENUE, -250]],
            [[EXEMPT, undefined, 500, undefined, undefined], [TAXED, 0, 250, undefined, undefined]]
        ]
    ])('reads %s', (_, lines, records) => {
        const reading: JournalEntryVatReading = read(lines);
        expect(recordsOf(reading)).toEqual(records);
        expect(reading.obstacle).toBeUndefined();
        expect(reading.isReasonOpen).toBe(false);
    });

    test('sees by the account that a customer never pays', () => {
        const reading: JournalEntryVatReading = read([[BAD_DEBTS, 100], [TAX, 19], [CLAIM, -119]]);
        expect(reading.records).toMatchObject([{ case: TAXED, rate: 19, net: -100, tax: -19, writtenOff: true }]);
        expect(reading.isReasonOpen).toBe(false);
    });

    test.each<[string, Line[], Named]>([
        ['of a sale', [[DISCOUNT, 20], [TAX, 3.8], [CLAIM, -23.8]], [TAXED, 19, -20, -3.8, TAX]],
        ['of a purchase', [['payables', 119], [RENT, -100], [INPUT_TAX, -19]], [BOUGHT, 19, -100, -19, INPUT_TAX]]
    ])('leaves open why the VAT %s is taken back while no account says it', (_, lines, record) => {
        const reading: JournalEntryVatReading = read(lines);
        expect(recordsOf(reading)).toEqual([record]);
        expect(reading).toMatchObject({ isReasonOpen: true });
        expect(reading.obstacle).toBeUndefined();
    });

    test.each<[string, Line[], JournalEntryVatObstacle]>([
        // 19 % of 1,000.00 are 190.00
        ['VAT that isn\'t that of its revenue', [[BANK, 1180], [REVENUE, -1000], [TAX, -180]], { kind: 'OTHER_AMOUNT', accountId: TAX, rate: 19, tax: 180, expected: 190 }],
        ['revenue without its VAT', [[BANK, 1190], [REVENUE, -1190]], { kind: 'REVENUE_WITHOUT_VAT', accountIds: [REVENUE], rates: [19] }],
        [
            'revenue of another rate without VAT',
            [[BANK, 226], [REVENUE, -100], [TAX, -19], [REDUCED_REVENUE, -107]],
            { kind: 'REVENUE_WITHOUT_VAT', accountIds: [REDUCED_REVENUE], rates: [7] }
        ],
        ['a debt nobody pays, without its VAT', [[BAD_DEBTS, 119], [CLAIM, -119]], { kind: 'REVENUE_WITHOUT_VAT', accountIds: [BAD_DEBTS], rates: [19] }],
        [
            'revenue less such a debt, without VAT',
            [[BANK, 100], [BAD_DEBTS, 19], [REVENUE, -119]],
            { kind: 'REVENUE_WITHOUT_VAT', accountIds: [BAD_DEBTS, REVENUE], rates: [19] }
        ],
        // nothing of the rate is left
        ['such a debt moved to the revenue', [[BAD_DEBTS, 100], [REVENUE, -100]], { kind: 'UNCLEAR' }],
        ['something else sold beside a sale', [[BANK, 169], [REVENUE, -100], [OTHER, -50], [TAX, -19]], { kind: 'UNCLEAR' }],
        ['balances carried forward', [[BANK, 100], [INPUT_TAX, 19], [OTHER, -119]], { kind: 'UNCLEAR' }],
        ['VAT deducted in part', [[RENT, 109.5], [INPUT_TAX, 9.5], [BANK, -119]], { kind: 'UNCLEAR' }],
        ['VAT on two accounts of a rate', [[RENT, 100], [OTHER, 100], [INPUT_TAX, 19], [OTHER_INPUT_TAX, 19], [BANK, -238]], { kind: 'UNCLEAR' }],
        ['VAT that waits although it is owed', [[BANK, 119], [REVENUE, -100], [WAITING_TAX, -19]], { kind: 'IS_OWED', accountId: TAX, bookedOn: WAITING_TAX }],
        ['VAT that no longer waits', [[WAITING_TAX, 19], [TAX, -19]], { kind: 'UNCLEAR' }],
        ['revenue without VAT that moves to another fiscal year', [[EXEMPT_REVENUE, 500], [OTHER, -500]], { kind: 'UNCLEAR' }],
        ['nothing about VAT', [[RENT, 1200], [BANK, -1200]], { kind: 'UNCLEAR' }]
    ])('says what is wrong with %s', (_, lines, obstacle) => {
        expect(read(lines).obstacle).toEqual(obstacle);
    });

    test.each<[string, VatMethod, Line[], Named]>([
        ['a price that changed', VatMethod.INVOICED, [[DISCOUNT, 20], [TAX, 3.8], [CLAIM, -23.8]], [TAXED, 19, -20, -3.8, TAX]],
        ['a sale less a fee', VatMethod.INVOICED, [[BANK, 117], ['fees', 2], [REVENUE, -100], [TAX, -19]], [TAXED, 19, 100, 19, TAX]],
        [
            'a sale that waits for less than its price',
            VatMethod.RECEIVED,
            [[CLAIM, 117], ['fees', 2], [REVENUE, -100], [WAITING_TAX, -19]],
            [TAXED, 19, 100, 19, WAITING_TAX]
        ]
    ])('reads %s, as the api does', (_, method, lines, record) => {
        const reading: JournalEntryVatReading = read(lines, method, WIDE_RULES);
        expect(recordsOf(reading)).toEqual([record]);
        expect(reading.obstacle).toBeUndefined();
        expect(reading.isReasonOpen).toBe(false);
    });

    test('reads what was sold without VAT by the kind its account is for', () => {
        const rules: PostingRulesModel = {
            ...RULES,
            revenueAccounts: [
                ...RULES.revenueAccounts,
                { categoryCode: 'AE', rate: 0, accountId: 'to-eu', saleKind: 'SERVICE_TO_EU' },
                { categoryCode: 'AE', rate: 0, accountId: 'abroad', saleKind: 'WORK_IN_EU' },
                { categoryCode: 'O', rate: 0, accountId: 'abroad', saleKind: 'OUTSIDE_EU' },
                { categoryCode: 'O', rate: 0, accountId: 'outside', saleKind: 'OUTSIDE_EU' },
                { categoryCode: 'O', rate: 0, accountId: 'open' }
            ]
        };
        for (const method of [VatMethod.INVOICED, VatMethod.RECEIVED]) {
            const reading: JournalEntryVatReading = read([[BANK, 180], [CLAIM, 20], ['to-eu', -150], ['outside', -50]], method, rules);
            expect(reading.obstacle).toBeUndefined();
            expect(reading.records).toEqual([
                { case: VatCase.UNCHARGED, saleKind: 'SERVICE_TO_EU', net: 150, due: 'ENTRY' },
                { case: VatCase.UNCHARGED, saleKind: 'OUTSIDE_EU', net: 50, due: 'ENTRY' }
            ]);
        }
        // the account doesn't tell which of two it was, or that it is one at all
        expect(read([[BANK, 100], ['abroad', -100]], VatMethod.INVOICED, rules)).toMatchObject({ records: [], obstacle: { kind: 'UNCLEAR' } });
        expect(read([[BANK, 100], ['open', -100]], VatMethod.INVOICED, rules)).toMatchObject({ records: [], obstacle: { kind: 'UNCLEAR' } });
    });

    // what each of them would be is worked out in the spec of the api
    test.each<[string, VatMethod, Line[]]>([
        ['VAT that is five cents off', VatMethod.INVOICED, [[BANK, 119.05], [REVENUE, -100], [TAX, -19.05]]],
        ['VAT on revenue free of it', VatMethod.INVOICED, [[BANK, 119], [EXEMPT_REVENUE, -100], [TAX, -19]]],
        ['input tax of what a customer owes', VatMethod.INVOICED, [[CLAIM, 100], [INPUT_TAX, 19], [BANK, -119]]],
        ['input tax of a discount to a customer', VatMethod.INVOICED, [[DISCOUNT, 100], [INPUT_TAX, 19], [BANK, -119]]],
        ['an amount that is the VAT of two rates', VatMethod.INVOICED, [[RENT, 7], [OTHER, 19], ['input-tax-of-both', 1.33], [BANK, -27.33]]],
        ['a purchase on an account of both kinds of VAT', VatMethod.INVOICED, [[RENT, 100], ['mixed-tax', 19], [BANK, -119]]],
        ['a debt partly never paid and partly lowered', VatMethod.INVOICED, [[DISCOUNT, 10], [BAD_DEBTS, 90], [TAX, 19], [CLAIM, -119]]],
        [
            'two rates that share a discount',
            VatMethod.INVOICED,
            [[BANK, 213.4], ['allowance', 10], [REVENUE, -100], [REDUCED_REVENUE, -100], [TAX, -17.1], [REDUCED_TAX, -6.3]]
        ],
        ['a debt paid after all, less something else', VatMethod.INVOICED, [[BANK, 95.2], ['allowance', 20], [BAD_DEBTS, -100], [TAX, -15.2]]],
        ['revenue taken back with something else', VatMethod.INVOICED, [[REVENUE, 100], ['allowance', 20], [TAX, 22.8], [CLAIM, -142.8]]],
        ['two amounts the VAT fits', VatMethod.INVOICED, [[RENT, 100], [OTHER, 100.05], [INPUT_TAX, 19], [BANK, -219.05]]],
        ['two things sold, one without VAT', VatMethod.INVOICED, [[BANK, 169], ['assets', -100], ['scrap', -50], [TAX, -19]]],
        ['two rates of one amount', VatMethod.INVOICED, [[RENT, 60], [OTHER, 40], [INPUT_TAX, 19], [REDUCED_INPUT_TAX, 7], [BANK, -126]]],
        ['VAT that waits by invoices', VatMethod.INVOICED, [[CLAIM, 119], [REVENUE, -100], [WAITING_TAX, -19]]],
        ['VAT that waits for nobody', VatMethod.RECEIVED, [['loans', 119], [REVENUE, -100], [WAITING_TAX, -19]]],
        ['VAT that waits although a part is paid', VatMethod.RECEIVED, [[BANK, 50], [CLAIM, 69], [REVENUE, -100], [WAITING_TAX, -19]]]
    ])('leaves %s open, as the api does', (_, method, lines) => {
        const { obstacle, isReasonOpen } = read(lines, method, WIDE_RULES);
        expect(obstacle != undefined || isReasonOpen).toBe(true);
    });

    test('lets the VAT wait for the customer by payments, on the account for it', () => {
        const { RECEIVED } = VatMethod;
        const unpaid: JournalEntryVatReading = read([[CLAIM, 1190], [REVENUE, -1000], [WAITING_TAX, -190]], RECEIVED);
        expect(recordsOf(unpaid)).toEqual([[TAXED, 19, 1000, 190, WAITING_TAX]]);
        expect(unpaid.obstacle).toBeUndefined();
        // the rate of an account that holds two is that of the amount
        expect(recordsOf(read([[CLAIM, 107], [REDUCED_REVENUE, -100], [WAITING_TAX, -7]], RECEIVED))).toEqual([[TAXED, 7, 100, 7, WAITING_TAX]]);
        expect(read([[CLAIM, 1190], [REVENUE, -1000], [TAX, -190]], RECEIVED).obstacle)
            .toEqual({ kind: 'STILL_WAITS', accountId: WAITING_TAX, bookedOn: TAX });
        // a credit note takes back what waits, and explains all it takes off the receivables
        expect(read([[REVENUE, 100], [WAITING_TAX, 19], [CLAIM, -119]], RECEIVED).obstacle).toBeUndefined();
        // a payment makes the VAT of its invoice owed, which the lines alone don't say
        expect(read([[BANK, 1190], [CLAIM, -1190]], RECEIVED).obstacle).toEqual({ kind: 'CUSTOMER_PAYMENT' });
        expect(read([[BANK, 1190], [CLAIM, -1190]]).obstacle).toEqual({ kind: 'UNCLEAR' });
    });

    test('proposes the amount of VAT whose amount before tax no line has, for an account of one rate', () => {
        // 11.90 / 0.19 = 62.6315…
        expect(read([[CLAIM, 500], [OTHER, -488.1], [TAX, -11.9]]).records).toEqual([{ rate: 19, net: 62.63, tax: 11.9, accountId: TAX, due: 'ENTRY' }]);
        expect(read([[CLAIM, 500], [OTHER, -481], [WAITING_TAX, -19]]).records).toEqual([{ tax: 19, accountId: WAITING_TAX, due: 'ENTRY' }]);
    });

    // 19 % of 100.00 are 19.00, which the company owes the tax office instead of the supplier, and deducts
    const SERVICE: Line[] = [[RENT, 100], [BUYER_INPUT_TAX, 19], [BUYER_VAT, -19], ['payables', -100]];

    test.each<[string, Line[], unknown[]]>([
        ['goods from the EU', [[RENT, 100], [GOODS_INPUT_TAX, 19], [GOODS_VAT, -19], [BANK, -100]], [
            ['BUYER_INPUT_TAX', 'EU_GOODS', 19, 100, 19, GOODS_INPUT_TAX],
            ['BUYER_VAT', 'EU_GOODS', 19, 100, 19, GOODS_VAT]
        ]],
        ['goods sent back', [['payables', 100], [GOODS_VAT, 19], [GOODS_INPUT_TAX, -19], [RENT, -100]], [
            ['BUYER_VAT', 'EU_GOODS', 19, -100, -19, GOODS_VAT],
            ['BUYER_INPUT_TAX', 'EU_GOODS', 19, -100, -19, GOODS_INPUT_TAX]
        ]],
        // 19 % of 150.00 are 28.50
        ['goods on two accounts', [[RENT, 100], [OTHER, 50], [GOODS_INPUT_TAX, 28.5], [GOODS_VAT, -28.5], [BANK, -150]], [
            ['BUYER_INPUT_TAX', 'EU_GOODS', 19, 150, 28.5, GOODS_INPUT_TAX],
            ['BUYER_VAT', 'EU_GOODS', 19, 150, 28.5, GOODS_VAT]
        ]],
        // the manager paid privately, which is a credit like the VAT owed
        ['goods on two accounts that a manager paid', [[RENT, 60], [OTHER, 40], [GOODS_INPUT_TAX, 19], [GOODS_VAT, -19], ['loan-of-manager', -100]], [
            ['BUYER_INPUT_TAX', 'EU_GOODS', 19, 100, 19, GOODS_INPUT_TAX],
            ['BUYER_VAT', 'EU_GOODS', 19, 100, 19, GOODS_VAT]
        ]],
        // import VAT has no rate, so the costs are those of the goods from the EU
        [
            'goods on two accounts beside import VAT',
            [[RENT, 60], [OTHER, 40], [GOODS_INPUT_TAX, 19], [IMPORT_VAT, 57], [GOODS_VAT, -19], [BANK, -157]],
            [
                ['BUYER_INPUT_TAX', 'EU_GOODS', 19, 100, 19, GOODS_INPUT_TAX],
                ['BUYER_INPUT_TAX', 'IMPORT_VAT', undefined, undefined, 57, IMPORT_VAT],
                ['BUYER_VAT', 'EU_GOODS', 19, 100, 19, GOODS_VAT]
            ]
        ],
        // a fee of 10.00 at 19 %, 57.00 of import VAT and 12.00 of customs duty
        ['the bill of a carrier', [['fees', 10], ['duty', 12], [INPUT_TAX, 1.9], [IMPORT_VAT, 57], ['payables', -80.9]], [
            [BOUGHT, undefined, 19, 10, 1.9, INPUT_TAX],
            ['BUYER_INPUT_TAX', 'IMPORT_VAT', undefined, undefined, 57, IMPORT_VAT]
        ]],
        ['import VAT paid to customs', [[IMPORT_VAT, 57], [BANK, -57]], [['BUYER_INPUT_TAX', 'IMPORT_VAT', undefined, undefined, 57, IMPORT_VAT]]]
    ])('reads %s, and what was bought by the account', (_, lines, records) => {
        const reading: JournalEntryVatReading = read(lines);
        expect(reading.records.map(({ case: is, kind, rate, net, tax, accountId }) => [is, kind, rate, net, tax, accountId])).toEqual(records);
        expect(reading).toMatchObject({ isReasonOpen: false, purchaseKinds: [] });
        expect(reading.obstacle).toBeUndefined();
    });

    test('asks what was bought where an account holds the VAT of several, and takes the answer', () => {
        const open: JournalEntryVatReading = read(SERVICE);
        expect(open.obstacle).toBeUndefined();
        expect(open.purchaseKinds.map(({ name }) => name)).toEqual(['EU_SERVICE', 'REAL_ESTATE', 'REVERSE_CHARGE']);
        expect(open.records.map(({ kind }) => kind)).toEqual([undefined, undefined]);
        const kindsOf: (kind: string) => (string | undefined)[] = kind => JournalEntryVatLineUtilities
            .resolveReading(linesOf(SERVICE), contextOf(VatMethod.INVOICED, RULES, kind))
            .records.map(record => record.kind);
        expect(kindsOf('EU_SERVICE')).toEqual(['EU_SERVICE', 'EU_SERVICE']);
        // what is left over of another account
        expect(kindsOf('EU_GOODS')).toEqual([undefined, undefined]);
    });

    test.each<[string, Line[], JournalEntryVatObstacle]>([
        ['input tax nobody owes', [[RENT, 100], [BUYER_INPUT_TAX, 19], [BANK, -119]], { kind: 'NOT_OWED', accountId: BUYER_INPUT_TAX }],
        [
            'input tax of goods beside the VAT of a service',
            [[RENT, 100], [GOODS_INPUT_TAX, 19], [BUYER_VAT, -19], [BANK, -100]],
            { kind: 'NOT_OWED', accountId: GOODS_INPUT_TAX }
        ],
        ['VAT owed twice for one cost', [[RENT, 100], [INPUT_TAX, 19], [BUYER_INPUT_TAX, 19], [BUYER_VAT, -19], [BANK, -119]], { kind: 'UNCLEAR' }],
        ['a service and goods', [[RENT, 100], [OTHER, 200], [BUYER_VAT, -19], [GOODS_VAT, -38], [BANK, -243]], { kind: 'UNCLEAR' }],
        ['VAT that isn\'t that of the cost', [[RENT, 200], [BUYER_INPUT_TAX, 19], [BUYER_VAT, -19], [BANK, -200]], { kind: 'UNCLEAR' }],
        ['two rates of one amount', [[RENT, 200], [BUYER_VAT, -19], ['buyer-vat-7', -7], [BANK, -174]], { kind: 'UNCLEAR' }],
        ['two rates of the same two costs', [[RENT, 60], [OTHER, 40], [BUYER_VAT, -19], ['buyer-vat-7', -7], [BANK, -74]], { kind: 'UNCLEAR' }],
        // 19 % of 100.02 are 19.00 as well
        ['two costs the VAT may be of', [[RENT, 100], [OTHER, 100.02], [BUYER_VAT, -19], [BANK, -181.02]], { kind: 'UNCLEAR' }],
        // 19 % of 70.00 and 7 % of 190.00 are 13.30
        ['an account of two rates that both fit', [[RENT, 70], [OTHER, 190], ['buyer-vat-of-both', -13.3], [BANK, -246.7]], { kind: 'UNCLEAR' }],
        [
            'input tax of another rate than the VAT',
            [[RENT, 100], ['buyer-input-tax-7', 7], [BUYER_VAT, -19], [BANK, -88]],
            { kind: 'NOT_OWED', accountId: 'buyer-input-tax-7' }
        ],
        [
            'input tax of VAT that is taken back',
            [[RENT, 100], [BUYER_INPUT_TAX, 19], [BUYER_VAT, 19], [BANK, -138]],
            { kind: 'NOT_OWED', accountId: BUYER_INPUT_TAX }
        ],
        ['input tax moved to the right account', [[BUYER_INPUT_TAX, 19], [INPUT_TAX, -19]], { kind: 'UNCLEAR' }],
        ['VAT without its cost', [[BUYER_INPUT_TAX, 19], [BUYER_VAT, -19]], { kind: 'UNCLEAR' }],
        ['VAT that moves', [[BUYER_VAT, 19], [SETTLEMENT, -19]], { kind: 'UNCLEAR' }],
        ['revenue beside VAT of what was bought', [[BANK, 1190], [REVENUE, -1190], [RENT, 100], [BUYER_VAT, -19], ['payables', -81]], {
            kind: 'REVENUE_WITHOUT_VAT',
            accountIds: [REVENUE],
            rates: [19]
        }]
    ])('says what is wrong with %s, of a supplier who bills none', (_, lines, obstacle) => {
        expect(read(lines)).toMatchObject({ obstacle, purchaseKinds: [] });
    });

    test('proposes what VAT of a supplier who bills none is of, where no line has it', () => {
        // 19.00 / 0.19 = 100.00
        expect(read([[GOODS_INPUT_TAX, 19], [GOODS_VAT, -19]]).records).toEqual([
            { case: 'BUYER_INPUT_TAX', kind: 'EU_GOODS', rate: 19, net: 100, tax: 19, accountId: GOODS_INPUT_TAX, due: 'ENTRY' },
            { case: 'BUYER_VAT', kind: 'EU_GOODS', rate: 19, net: 100, tax: 19, accountId: GOODS_VAT, due: 'ENTRY' }
        ]);
        // VAT that is paid or moved is of nothing that was bought
        for (const account of [SETTLEMENT, BANK]) {
            expect(read([[BUYER_VAT, 19], [account, -19]]).records).toEqual([{ case: TRANSFER, tax: -19, accountId: BUYER_VAT }]);
        }
        expect(read([[BUYER_INPUT_TAX, 19], [INPUT_TAX, -19]]).records.map(record => record.case)).toEqual([TRANSFER, TRANSFER]);
    });

    test('reads two rates of a supplier who bills none, each with its cost', () => {
        const { records, obstacle } = read([[RENT, 100], [OTHER, 50], [BUYER_VAT, -19], ['buyer-vat-7', -3.5], [BANK, -127.5]]);
        expect(records.map(({ rate, net, tax }) => [rate, net, tax])).toEqual([[19, 100, 19], [7, 50, 3.5]]);
        expect(obstacle).toBeUndefined();
    });

    test('splits the VAT off revenue booked with it, and adds it to revenue booked without it', () => {
        // 1,190.00 / 1.19 = 1,000.00
        expect(fix([[BANK, 1190], [REVENUE, -1190]])).toEqual({ kind: 'SPLIT', lines: linesOf([[BANK, 1190], [REVENUE, -1000], [TAX, -190]]) });
        // 100.00 / 1.07 = 93.457…
        expect(fix([[CLAIM, 100], [REDUCED_REVENUE, -60], [REDUCED_REVENUE, -40]]))
            .toEqual({ kind: 'SPLIT', lines: linesOf([[CLAIM, 100], [REDUCED_REVENUE, -93.46], [REDUCED_TAX, -6.54]]) });
        expect(fix([[REVENUE, 1190], [CLAIM, -1190]])).toEqual({ kind: 'SPLIT', lines: linesOf([[REVENUE, 1000], [CLAIM, -1190], [TAX, 190]]) });
        expect(fix([[BANK, 1190], [REVENUE, -1000]])).toEqual({ kind: 'ADD', lines: linesOf([[BANK, 1190], [REVENUE, -1000], [TAX, -190]]) });
        // by payments, what a customer has yet to pay waits
        expect(fix([[CLAIM, 1190], [REVENUE, -1190]], VatMethod.RECEIVED)?.lines.at(-1)).toEqual({ accountId: WAITING_TAX, credit: 190 });
        // short of something else as well
        expect(fix([[BANK, 1100], [REVENUE, -1000]])).toBeUndefined();
    });

    test('does the same for a debt nobody pays, and only where the lines say which account holds the VAT', () => {
        // 119.00 / 1.19 = 100.00, and by payments the VAT that waits is taken back
        expect(fix([[BAD_DEBTS, 119], [CLAIM, -119]])).toEqual({ kind: 'SPLIT', lines: linesOf([[BAD_DEBTS, 100], [CLAIM, -119], [TAX, 19]]) });
        expect(fix([[BAD_DEBTS, 100], [CLAIM, -119]], VatMethod.RECEIVED))
            .toEqual({ kind: 'ADD', lines: linesOf([[BAD_DEBTS, 100], [CLAIM, -119], [WAITING_TAX, 19]]) });
        // 19 % of 100.00 less 10.00 are 17.10
        const both: Line[] = [[BANK, 107.1], [BAD_DEBTS, 10], [REVENUE, -100]];
        expect(fix(both)).toEqual({ kind: 'ADD', lines: linesOf([...both, [TAX, -17.1]]) });
        expect(fix([[BANK, 107.1], [BAD_DEBTS, 11.9], [REVENUE, -119]])).toBeUndefined();
    });

    test('takes the VAT of either rate for an account of two, and proposes none of them', () => {
        const rules: PostingRulesModel = { ...RULES, badDebtAccounts: [{ rate: 19, accountId: BAD_DEBTS }, { rate: 7, accountId: BAD_DEBTS }] };
        const lines: Line[] = [[BAD_DEBTS, 100], [CLAIM, -100]];
        const { obstacle } = read(lines, VatMethod.INVOICED, rules);
        expect(obstacle).toEqual({ kind: 'REVENUE_WITHOUT_VAT', accountIds: [BAD_DEBTS], rates: [7, 19] });
        expect(JournalEntryVatLineUtilities.resolveFix(linesOf(lines), obstacle ?? { kind: 'UNCLEAR' }, contextOf(VatMethod.INVOICED, rules))).toBeUndefined();
        const reduced: JournalEntryVatReading = read([[BAD_DEBTS, 100], [REDUCED_TAX, 7], [CLAIM, -107]], VatMethod.INVOICED, rules);
        expect(recordsOf(reduced)).toEqual([[TAXED, 7, -100, -7, REDUCED_TAX]]);
        expect(reduced.obstacle).toBeUndefined();
    });

    test('moves the VAT to the account it belongs on, and leaves lines alone that say it, or where only the user knows', () => {
        expect(fix([[CLAIM, 1190], [REVENUE, -1000], [TAX, -190]], VatMethod.RECEIVED))
            .toEqual({ kind: 'MOVE', lines: linesOf([[CLAIM, 1190], [REVENUE, -1000], [WAITING_TAX, -190]]) });
        expect(fix([[BANK, 1180], [REVENUE, -1000], [TAX, -180]])).toBeUndefined();
        expect(fix([[BANK, 1190], [REVENUE, -1000], [TAX, -190]])).toBeUndefined();
    });

    test('reads every change it proposes', () => {
        for (const lines of [[[BANK, 1190], [REVENUE, -1190]], [[BANK, 119], [REVENUE, -100], [WAITING_TAX, -19]]] satisfies Line[][]) {
            const changed: JournalEntryLine[] = fix(lines)?.lines ?? [];
            const { records, obstacle } = JournalEntryVatLineUtilities.resolveReading(changed, contextOf(VatMethod.INVOICED));
            expect(obstacle).toBeUndefined();
            expect(records).toHaveLength(1);
        }
    });
});