import { describe, expect, test } from 'vitest';
import { PostingRulesModel, VatCase, VatPaymentAccountsModel } from 'zibri-contract';

import { ACCOUNT_IDS, POSTING_RULES, VAT_ACCOUNT_IDS, VAT_PAYMENT_ACCOUNTS } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntryVatTradeUtilities } from './journal-entry-vat-trade.utilities';

const { bank: BANK, receivables: CLAIM, revenue: REVENUE, outputTax: TAX, rent: RENT, capital: CAPITAL } = ACCOUNT_IDS;
const { assetSales: MACHINE, discount: DISCOUNT } = VAT_ACCOUNT_IDS;
const OFFICE: string = 'office';
const EQUIPMENT: string = 'equipment';
const DEPRECIATION: string = 'depreciation';
const DIFFERENCE: string = 'difference-19';
const INPUT_TAX: string = 'input-tax-19';
const BUYER_VAT: string = 'buyer-vat-19';

const RULES: PostingRulesModel = {
    ...POSTING_RULES,
    paymentDifferenceAccounts: [{ rate: 19, accountId: DIFFERENCE }, { rate: 0, accountId: 'difference-0' }]
};

const ACCOUNTS: VatPaymentAccountsModel = {
    ...VAT_PAYMENT_ACCOUNTS,
    questions: VAT_PAYMENT_ACCOUNTS.questions.map(question => question.isOfSales ? question : { ...question, accountIds: [RENT, OFFICE, EQUIPMENT, DEPRECIATION] }),
    costAccountIds: [RENT, OFFICE]
};

// debit above zero, credit below, as an entry balances to zero. The amounts are read as credits less debits, in cents
type Line = [accountId: string, amount: number];

function amountsOf(lines: Line[]): Map<string, number> {
    return new Map(lines.map(([accountId, amount]) => [accountId, -Math.round(amount * 100)]));
}

function recordOf(kind: JournalEntryVatRecord['case'], net: number, tax: number, rate: number = 19): JournalEntryVatRecord {
    return { case: kind, rate, net, tax, due: 'ENTRY' };
}

const { TAXED, INPUT_TAX: BOUGHT, EXEMPT } = VatCase;

describe('JournalEntryVatTradeUtilities', () => {
    test('names every account of something sold once for each rate, by what it is named for first', () => {
        const rules: PostingRulesModel = {
            ...RULES,
            revenueAccounts: [
                { categoryCode: 'S', rate: 19, accountId: REVENUE },
                { categoryCode: 'E', rate: 0, accountId: 'exempt' },
                { categoryCode: 'AE', rate: 0, accountId: 'abroad', saleKind: 'WORK_IN_EU' },
                { categoryCode: 'AE', rate: 0, accountId: 'abroad', saleKind: 'SERVICE_TO_EU' }
            ],
            badDebtAccounts: [{ rate: 19, accountId: DIFFERENCE }, { rate: 7, accountId: DIFFERENCE }, { rate: 7, accountId: 'exempt' }]
        };
        expect(JournalEntryVatTradeUtilities.resolveNamedAccounts(rules)).toEqual([
            { categoryCode: 'S', rate: 19, accountId: REVENUE, saleKinds: [] },
            { categoryCode: 'E', rate: 0, accountId: 'exempt', saleKinds: [] },
            // one account for both, whatever the order of the rules
            { categoryCode: 'AE', rate: 0, accountId: 'abroad', saleKinds: ['SERVICE_TO_EU', 'WORK_IN_EU'] },
            { categoryCode: 'S', rate: 19, accountId: DIFFERENCE, saleKinds: [] },
            { categoryCode: 'S', rate: 7, accountId: DIFFERENCE, saleKinds: [] }
        ]);
        expect(JournalEntryVatTradeUtilities.resolveNamedAccounts(undefined)).toEqual([]);
    });

    // the same entries as in the cases of the api
    test.each<[string, Line[], [string[], number] | undefined]>([
        ['a machine that is sold used', [[BANK, 500], [MACHINE, -500]], [[MACHINE], 50_000]],
        ['a discount', [[DISCOUNT, 10], [CLAIM, -10]], [[DISCOUNT], -1000]],
        ['a discount of a sale', [[CLAIM, 109], [DISCOUNT, 10], [REVENUE, -100], [TAX, -19]], [[DISCOUNT], -1000]],
        ['something the staff get for free', [[RENT, 300], [MACHINE, -300]], [[MACHINE], 30_000]],
        // something cost less, and was booked as income at first
        ['income moved to a cost', [[MACHINE, 100], [RENT, -100]], undefined],
        ['revenue moved between accounts', [[MACHINE, 100], [REVENUE, -100]], undefined],
        ['two sales accounts that cancel out', [[BANK, 100], [MACHINE, 50], [DISCOUNT, -50], [REVENUE, -100]], undefined],
        ['an asset written up', [[EQUIPMENT, 100], [MACHINE, -100]], undefined],
        ['securities worth more than they cost', [['securities', 100], [BANK, -60], [MACHINE, -40]], undefined],
        ['revenue the posting rules name', [[BANK, 119], [REVENUE, -119]], undefined]
    ])('finds what is sold: %s', (_, lines, expected) => {
        const sale: object | undefined = JournalEntryVatTradeUtilities.findSale(ACCOUNTS, RULES, amountsOf(lines));
        expect(sale).toEqual(expected == undefined ? undefined : { accountIds: expected[0], amount: expected[1] });
    });

    test.each<[string, Line[], JournalEntryVatRecord[], number]>([
        ['nothing', [[BANK, 500], [MACHINE, -500]], [], 50_000],
        ['its VAT', [[BANK, 595], [MACHINE, -500], [TAX, -95]], [recordOf(TAXED, 500, 95)], 0],
        ['that it is exempt', [[BANK, 500], [MACHINE, -500]], [{ case: EXEMPT, net: 500, due: 'ENTRY' }], 0],
        ['the VAT of a part', [[BANK, 169], [MACHINE, -100], [DISCOUNT, -50], [TAX, -19]], [recordOf(TAXED, 100, 19)], 5000],
        ['the VAT of the sale without its discount', [[CLAIM, 109], [DISCOUNT, 10], [REVENUE, -100], [TAX, -19]], [recordOf(TAXED, 100, 19)], -1000],
        // 90.00 x 19 % = 17.10
        ['the VAT of what is left', [[CLAIM, 107.1], [DISCOUNT, 10], [REVENUE, -100], [TAX, -17.1]], [recordOf(TAXED, 90, 17.1)], 0],
        ['a cent less', [[BANK, 595], [MACHINE, -500.01], [TAX, -94.99]], [recordOf(TAXED, 500, 94.99)], 0],
        ['two cents less', [[BANK, 595], [MACHINE, -500.02], [TAX, -94.98]], [recordOf(TAXED, 500, 94.98)], 2],
        ['the VAT of something bought', [[MACHINE, -119], [RENT, 100], [INPUT_TAX, 19]], [recordOf(BOUGHT, 100, 19)], 11_900]
    ])('leaves open of something sold what its records don\'t say, which say %s', (_, lines, records, open) => {
        const amounts: Map<string, number> = amountsOf(lines);
        const sale: { accountIds: string[], amount: number } = JournalEntryVatTradeUtilities.findSale(ACCOUNTS, RULES, amounts) ?? { accountIds: [], amount: 0 };
        expect(sale.accountIds).not.toEqual([]);
        expect(JournalEntryVatTradeUtilities.resolveOpenSale(sale, records, RULES, amounts, 2)).toBe(open);
    });

    test.each<[string, Line[], [string[], number] | undefined]>([
        ['a cost that is paid', [[RENT, 100], [BANK, -100]], [[RENT], 10_000]],
        ['two costs that are paid', [[RENT, 100], [OFFICE, 30], [BANK, -130]], [[RENT, OFFICE], 13_000]],
        ['a fee kept of a sale', [[BANK, 90], [RENT, 10], [REVENUE, -100]], [[RENT], 1000]],
        ['costs moved between accounts', [[RENT, 100], [OFFICE, -100]], undefined],
        ['money received back', [[BANK, 100], [RENT, -100]], undefined],
        ['a debt that is paid', [['payables', 100], [BANK, -100]], undefined],
        ['a cost the owner paid, on an account that isn\'t named', [[RENT, 100], [CAPITAL, -100]], undefined],
        ['something sold', [[MACHINE, 100], [BANK, -100]], undefined],
        ['an asset written up', [[EQUIPMENT, 100], [MACHINE, -100]], undefined]
    ])('finds what is bought: %s', (_, lines, expected) => {
        const purchase: object | undefined = JournalEntryVatTradeUtilities.findPurchase(ACCOUNTS, amountsOf(lines), false);
        expect(purchase).toEqual(expected == undefined ? undefined : { accountIds: expected[0], amount: expected[1] });
    });

    // bought for 1,000.00, depreciated by 800.00, and sold for 500.00
    const SOLD: Line[] = [[MACHINE, -500], [TAX, -95]];
    const DISPOSAL: Line[] = [[DEPRECIATION, 800], ['book-value', 200]];
    test.each<[string, Line[], [string[], number] | undefined]>([
        ['the fee kept of it', [[BANK, 585], [RENT, 10], ...SOLD], [[RENT], 1000]],
        ['nothing, as it only leaves the books', [[BANK, 595], ...DISPOSAL, [EQUIPMENT, -1000], ...SOLD], undefined],
        ['the fee, while it leaves the books', [[BANK, 585], [RENT, 10], ...DISPOSAL, [EQUIPMENT, -1000], ...SOLD], [[RENT], 1000]],
        ['another one it is traded in for', [[EQUIPMENT, 595], ...SOLD], [[EQUIPMENT], 59_500]],
        // 1,300.00 for the new one less the 1,000.00 of the old one, and 800.00
        ['another one, while it leaves the books', [[EQUIPMENT, 300], ...DISPOSAL, [BANK, -705], ...SOLD], [[EQUIPMENT, DEPRECIATION], 110_000]]
    ])('finds what is bought beside an asset that is sold: %s', (_, lines, expected) => {
        const purchase: object | undefined = JournalEntryVatTradeUtilities.findPurchase(ACCOUNTS, amountsOf(lines), true);
        expect(purchase).toEqual(expected == undefined ? undefined : { accountIds: expected[0], amount: expected[1] });
    });

    test.each<[string, Line[], JournalEntryVatRecord[], number]>([
        ['nothing', [[RENT, 100], [BANK, -100]], [], 10_000],
        ['its VAT', [[RENT, 100], [INPUT_TAX, 19], [BANK, -119]], [recordOf(BOUGHT, 100, 19)], 0],
        ['the VAT of one of two', [[RENT, 100], [OFFICE, 30], [INPUT_TAX, 19], [BANK, -149]], [recordOf(BOUGHT, 100, 19)], 3000],
        // half of the 19.00 are deducted, so the other 9.50 are a cost as well
        ['its VAT, deducted in part', [[RENT, 109.5], [INPUT_TAX, 9.5], [BANK, -119]], [recordOf(BOUGHT, 100, 9.5)], 0],
        ['its VAT, deducted in part, with something else', [[RENT, 119.5], [INPUT_TAX, 9.5], [BANK, -129]], [recordOf(BOUGHT, 100, 9.5)], 1000],
        ['VAT owed as the buyer that isn\'t deducted', [[RENT, 119], [BUYER_VAT, -19], [BANK, -100]], [recordOf('BUYER_VAT', 100, 19)], 0],
        [
            'VAT owed as the buyer that is deducted',
            [[RENT, 100], [BANK, -100]],
            [recordOf('BUYER_VAT', 100, 19), recordOf('BUYER_INPUT_TAX', 100, 19)],
            0
        ],
        ['VAT owed and deducted, with something else', [[RENT, 119], [BANK, -119]], [recordOf('BUYER_VAT', 100, 19), recordOf('BUYER_INPUT_TAX', 100, 19)], 1900],
        // customs charge it on what the entry doesn't book
        ['import VAT', [[RENT, 10], ['import-vat', 19], [BANK, -29]], [{ case: 'BUYER_INPUT_TAX', tax: 19, due: 'ENTRY' }], 1000],
        ['VAT of something else taken back', [[RENT, 100], [BANK, -100]], [recordOf(BOUGHT, -100, -19)], 10_000],
        // a price reduction of 20.00, of which a part or all is booked as a cost
        ['the VAT of a price reduction', [[RENT, 20], [TAX, 3.8], [CLAIM, -23.8]], [recordOf(TAXED, -20, -3.8)], 0],
        ['the VAT of a price reduction, with something else', [[RENT, 25], [TAX, 3.8], [CLAIM, -28.8]], [recordOf(TAXED, -20, -3.8)], 500],
        ['the VAT of a price reduction partly on its own account', [[RENT, 12], [DIFFERENCE, 8], [TAX, 3.8], [CLAIM, -23.8]], [recordOf(TAXED, -20, -3.8)], 0],
        [
            'the VAT of such a reduction, with something else',
            [[RENT, 13], [DIFFERENCE, 8], [TAX, 3.8], [CLAIM, -24.8]],
            [recordOf(TAXED, -20, -3.8)],
            100
        ],
        ['the VAT of a sale, of which someone kept a fee', [[BANK, 109], [RENT, 10], [REVENUE, -100], [TAX, -19]], [recordOf(TAXED, 100, 19)], 1000],
        ['the VAT of more than was bought', [[RENT, 90], [INPUT_TAX, 19], [BANK, -109]], [recordOf(BOUGHT, 100, 19)], 0]
    ])('leaves open of something bought what its records don\'t say, which say %s', (_, lines, records, open) => {
        const amounts: Map<string, number> = amountsOf(lines);
        const purchase: { accountIds: string[], amount: number } = JournalEntryVatTradeUtilities.findPurchase(ACCOUNTS, amounts, false) ?? { accountIds: [], amount: 0 };
        expect(purchase.accountIds).not.toEqual([]);
        const soldIds: string[] = JournalEntryVatTradeUtilities.resolveSoldIds(ACCOUNTS, RULES);
        expect(JournalEntryVatTradeUtilities.resolveOpenPurchase(purchase, records, soldIds, amounts, 2)).toBe(open);
    });

    test('takes a record as unfinished until it says what it is, and of how much', () => {
        for (const [record, isUnfinished] of [
            [{ due: 'ENTRY' }, true],
            [{ net: 100, tax: 19 }, true],
            [{ case: TAXED }, true],
            [{ case: EXEMPT, net: 100 }, false],
            [{ case: 'BUYER_INPUT_TAX', tax: 19 }, false],
            [{ case: VatCase.NO_EFFECT }, false]
        ] satisfies [JournalEntryVatRecord, boolean][]) {
            expect(JournalEntryVatTradeUtilities.isUnfinished(record)).toBe(isUnfinished);
        }
    });
});
