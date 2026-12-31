import { VatReason, VatReasonQuestion } from '@service-soft/ngx-bookkeeping/vat-reason';
import { describe, expect, test } from 'vitest';

import { VAT_DOMESTIC_QUESTION, VAT_EU_QUESTION, VAT_EU_TAXED_QUESTION } from '../fixtures/bookkeeping.fixtures';
import { type ExpenseItem } from './expense-item.model';
import { ExpenseItemUtilities } from './expense-item.utilities';
import { type ExpenseSupplier } from './expense-supplier.entity';
import { ExpenseVatReasonUtilities } from './expense-vat-reason.utilities';
import { type Expense } from './expense.entity';

const UNTAXED: VatReasonQuestion = { rate: 0, isAsked: true, kinds: VAT_EU_QUESTION.kinds };

const TAXED: VatReasonQuestion = { rate: 19, isAsked: true, kinds: VAT_EU_TAXED_QUESTION.kinds };

const SERVICE: VatReason = { countryId: 'IE', vatKind: 'EU_SERVICE', owedRate: 19, questions: [UNTAXED, { ...TAXED, isAsked: false, kinds: [] }] };

// a supplier from abroad that states German VAT as well
const BOTH: VatReason = { countryId: 'IE', questions: [UNTAXED, TAXED] };

// a service of 100, two of 0.03 for each of which 0.0057 are owed, a hotel of 80 and paper with VAT
const MIXED: Partial<Expense> = withTotals({
    currency: 'EUR',
    vatReason: SERVICE,
    items: [
        { rate: 0, net: 100, vatReason: '19:EU_SERVICE' },
        { rate: 0, net: 0.03, vatReason: '7:EU_SERVICE' },
        { rate: 0, net: 80, vatReason: ':NONE' },
        { rate: 19, net: 10 },
        { rate: 0, net: 0.03, vatReason: '19:EU_SERVICE' }
    ]
});

// the reasons of the items, after the change the user made to them.
function resolveReasons(items: ExpenseItem[], vatReason: VatReason | undefined): (string | undefined)[] {
    return ExpenseVatReasonUtilities.resolveReasons(items, vatReason).items.map(item => item.vatReason);
}

function withTotals(expense: Partial<Expense>): Partial<Expense> {
    return { ...expense, ...ExpenseItemUtilities.resolveChange(expense) };
}

/* eslint-disable unicorn/no-null -- the api takes null for a kind without VAT the company owes */
describe('ExpenseVatReasonUtilities', () => {
    test('needs a reason where the api asks for one of the VAT rate', () => {
        expect(ExpenseVatReasonUtilities.resolveRates(MIXED)).toEqual([0, 19]);
        expect(ExpenseVatReasonUtilities.resolveRates({ items: [{}] })).toEqual([]);
        expect(ExpenseVatReasonUtilities.resolveRates({})).toEqual([]);

        expect([{ rate: 0 }, { rate: 19 }, { rate: 7 }, {}].map(item => ExpenseVatReasonUtilities.isAsked(item, BOTH))).toEqual([true, true, false, false]);
        expect(ExpenseVatReasonUtilities.isAsked({ rate: 19 }, SERVICE)).toBe(false);
        expect(ExpenseVatReasonUtilities.isAsked({ rate: 0 }, undefined)).toBe(false);
        // while the country isn't known, which most suppliers with VAT share with the books
        const unknown: VatReason = { questions: [{ ...UNTAXED, kinds: [] }, { ...TAXED, kinds: [] }] };
        expect([{ rate: 0 }, { rate: 19 }].map(item => ExpenseVatReasonUtilities.isAsked(item, unknown))).toEqual([true, false]);
    });

    test('starts an item with the reason it proposes, until the user chose one', () => {
        const ofTaxed: VatReasonQuestion = { ...TAXED, isAsked: false, kinds: [] };
        const proposed: VatReason = {
            ...SERVICE,
            questions: [{ ...UNTAXED, proposed: { vatKind: 'EU_SERVICE', owedRate: 19 }, proposedBy: 'EH-2026-03' }, ofTaxed]
        };
        const { items, vatReason } = ExpenseVatReasonUtilities.resolveReasons([{ rate: 0 }, { rate: 19 }, {}, { rate: 0 }], proposed);
        expect(items.map(item => item.vatReason)).toEqual(['19:EU_SERVICE', undefined, undefined, '19:EU_SERVICE']);
        // it still says where it is from
        expect(vatReason).toBeUndefined();

        const [first, ...others]: ExpenseItem[] = items;
        const chosen: ReturnType<typeof ExpenseVatReasonUtilities.resolveReasons> = ExpenseVatReasonUtilities
            .resolveReasons([{ ...first, vatReason: ':NONE' }, ...others], proposed);
        expect(chosen.items.map(item => item.vatReason)).toEqual([':NONE', undefined, undefined, ':NONE']);
        expect(chosen.vatReason?.questions).toEqual([{ ...UNTAXED, proposed: { vatKind: 'EU_SERVICE', owedRate: 19 }, proposedBy: undefined }, ofTaxed]);
    });

    test('keeps the reasons of each VAT rate apart', () => {
        const proposed: VatReason = {
            ...BOTH,
            questions: [
                { ...UNTAXED, proposed: { vatKind: 'NONE' }, proposedBy: 'EH-1' },
                { ...TAXED, proposed: { vatKind: 'SUPPLIER_VAT' }, proposedBy: 'EH-2' }
            ]
        };
        const { items } = ExpenseVatReasonUtilities.resolveReasons([{ rate: 19 }, { rate: 0 }, { rate: 19 }], proposed);
        expect(items.map(item => item.vatReason)).toEqual([':SUPPLIER_VAT', ':NONE', ':SUPPLIER_VAT']);

        const [first, ...others]: ExpenseItem[] = items;
        const chosen: ReturnType<typeof ExpenseVatReasonUtilities.resolveReasons> = ExpenseVatReasonUtilities
            .resolveReasons([{ ...first, vatReason: '19:EU_SERVICE' }, ...others], proposed);
        expect(chosen.items.map(item => item.vatReason)).toEqual(['19:EU_SERVICE', ':NONE', '19:EU_SERVICE']);
        expect(chosen.vatReason?.questions?.map(({ proposedBy }) => proposedBy)).toEqual(['EH-1', undefined]);
    });

    test('asks again once an item has another VAT rate, and not while the rate is typed', () => {
        const [chosen]: ExpenseItem[] = ExpenseVatReasonUtilities.resolveReasons([{ rate: 0, vatReason: '19:EU_SERVICE' }], BOTH).items;
        // both rates offer it, but it means another thing for each
        expect(resolveReasons([{ ...chosen, rate: 19 }], BOTH)).toEqual([undefined]);
        // also before the question about the other rate loaded
        expect(resolveReasons([{ ...chosen, rate: 7 }], { ...BOTH, vatKind: 'EU_SERVICE' })).toEqual([undefined]);
        const typing: ExpenseItem[] = ExpenseVatReasonUtilities.resolveReasons([{ ...chosen, rate: undefined }], BOTH).items;
        expect(resolveReasons(typing.map(item => ({ ...item, rate: 0 })), BOTH)).toEqual(['19:EU_SERVICE']);
    });

    test('fills in the reason of the item above that the user chose, and follows it until the item has its own', () => {
        const start: ExpenseItem[] = ExpenseVatReasonUtilities.resolveReasons([{ rate: 0 }, { rate: 0 }, { rate: 0 }], SERVICE).items;
        expect(start.map(item => item.vatReason)).toEqual([undefined, undefined, undefined]);
        const choose: (items: ExpenseItem[], index: number, vatReason: string) => ExpenseItem[] = (items, index, vatReason) => ExpenseVatReasonUtilities
            .resolveReasons(items.map((item, position) => position === index ? { ...item, vatReason } : item), SERVICE).items;

        const middle: ExpenseItem[] = choose(start, 1, ':NONE');
        expect(middle.map(item => item.vatReason)).toEqual([':NONE', ':NONE', ':NONE']);
        const first: ExpenseItem[] = choose(middle, 0, '19:EU_SERVICE');
        expect(first.map(item => item.vatReason)).toEqual(['19:EU_SERVICE', ':NONE', ':NONE']);
        // one the user corrects takes those with it that it filled in
        expect(choose(first, 1, '7:EU_SERVICE').map(item => item.vatReason)).toEqual(['19:EU_SERVICE', '7:EU_SERVICE', '7:EU_SERVICE']);
        // also a new one
        expect(resolveReasons([...first, { rate: 0 }], SERVICE)).toEqual(['19:EU_SERVICE', ':NONE', ':NONE', ':NONE']);
        // the same as another isn't the same as following it
        const same: ExpenseItem[] = choose(choose(first, 2, '7:EU_SERVICE'), 2, ':NONE');
        expect(choose(same, 1, '19:EU_SERVICE').map(item => item.vatReason)).toEqual(['19:EU_SERVICE', '19:EU_SERVICE', ':NONE']);
    });

    test('says what the reason of an item means', () => {
        expect(ExpenseVatReasonUtilities.findKind({ rate: 0, vatReason: '7:EU_SERVICE' }, BOTH)).toBe(VAT_EU_QUESTION.kinds[0]);
        expect(ExpenseVatReasonUtilities.findKind({ rate: 19, vatReason: '7:EU_SERVICE' }, BOTH)).toBe(VAT_EU_TAXED_QUESTION.kinds[0]);
        expect(ExpenseVatReasonUtilities.findKind({ rate: 0 }, BOTH)).toBeUndefined();
        expect(ExpenseVatReasonUtilities.findKind({ rate: 0, vatReason: ':NONE' }, { countryId: 'IE' })).toBeUndefined();
    });

    test('states the amounts without VAT once for each reason, and those with VAT by their rate', () => {
        expect(ExpenseVatReasonUtilities.toTotals(MIXED, 2)).toEqual([
            { rate: 0, net: '100.03', tax: '0.00', vatKind: 'EU_SERVICE', owedRate: 19 },
            { rate: 0, net: '0.03', tax: '0.00', vatKind: 'EU_SERVICE', owedRate: 7 },
            { rate: 0, net: '80.00', tax: '0.00', vatKind: 'NONE', owedRate: null },
            { rate: 19, net: '10.00', tax: '1.90' }
        ]);
    });

    test.each<[string, number[], number | undefined, string[]]>([
        // 100 x 19 % = 19.00 and 50 x 19 % = 9.50
        ['the one worked out', [100, 50], undefined, ['19.00', '9.50']],
        // 0.03 x 19 % = 0.0057 is a cent each, while 0.06 x 19 % = 0.0114 is one for both
        ['a cent less for both than for each', [0.03, 0.03], undefined, ['0.01', '0.00']],
        // three cents more, two of them for the first, as 3 x 100 / 150 = 2
        ['another one the document states, by their size', [100, 50], 28.53, ['19.02', '9.51']],
        // a discount: 19.00 - 1.90 = 17.10, and 3 x 100 / 110 = 2.7
        ['for a discount', [100, -10], 17.13, ['19.03', '-1.90']],
        ['nothing for nothing', [0, 0], undefined, ['0.00', '0.00']]
    ])('shares the VAT of a rate among its reasons: %s', (_, [first, second], tax, taxes) => {
        const start: Partial<Expense> = withTotals({
            currency: 'EUR',
            vatReason: BOTH,
            items: [{ rate: 19, net: first, vatReason: '19:EU_SERVICE' }, { rate: 19, net: second, vatReason: ':SUPPLIER_VAT' }]
        });
        const expense: Partial<Expense> = tax == undefined
            ? start
            : withTotals({ ...start, taxDiffers: true, totals: start.totals?.map(total => ({ ...total, tax })) });
        const totals: ReturnType<typeof ExpenseVatReasonUtilities.toTotals> = ExpenseVatReasonUtilities.toTotals(expense, 2);
        expect(totals.map(total => total.tax)).toEqual(taxes);
        expect(totals).toMatchObject([
            { rate: 19, net: first?.toFixed(2), vatKind: 'EU_SERVICE', owedRate: 19 },
            { rate: 19, net: second?.toFixed(2), vatKind: 'SUPPLIER_VAT', owedRate: null }
        ]);
        // the form shows them as one rate again
        expect(ExpenseItemUtilities.resolveValues({ currency: 'EUR', totals }).totals).toMatchObject([{ rate: 19 }]);
    });

    test('states no reason for books that ask for none', () => {
        const expense: Partial<Expense> = withTotals({ currency: 'EUR', items: [{ rate: 0, net: 5 }, { rate: 0, net: 6 }] });
        expect(ExpenseVatReasonUtilities.toTotals(expense, 2)).toEqual([{ rate: 0, net: '11.00', tax: '0.00' }]);
        expect(ExpenseVatReasonUtilities.toModel({ rate: 0 })).toEqual({});
    });

    test('states the reason of an item', () => {
        expect(ExpenseVatReasonUtilities.toModel({ rate: 0, vatReason: '19:EU_SERVICE' })).toEqual({ vatKind: 'EU_SERVICE', owedRate: 19 });
        expect(ExpenseVatReasonUtilities.toModel({ rate: 0, vatReason: ':NONE' })).toEqual({ vatKind: 'NONE', owedRate: null });
        expect(ExpenseVatReasonUtilities.toModel({ rate: 19, vatReason: ':SUPPLIER_VAT' })).toEqual({ vatKind: 'SUPPLIER_VAT', owedRate: null });
        expect(ExpenseVatReasonUtilities.toModel({ rate: 19 })).toEqual({});
    });

    test('works out the VAT the company owes itself of what a rate adds up to', () => {
        // 100.03 x 19 % = 19.0057, and 0.03 x 7 % = 0.0021
        expect(ExpenseVatReasonUtilities.resolveOwedTaxes(MIXED, 2)).toEqual([{ rate: 19, tax: 1901 }, { rate: 7, tax: 0 }]);
        expect(ExpenseVatReasonUtilities.resolveOwedTaxes({ ...MIXED, items: [{ rate: 0, net: 5 }] }, 2)).toEqual([]);
        // also of a service with VAT, of its net: 200 x 19 % = 38.00, with 100.03 x 19 % = 19.0057
        const taxed: ExpenseItem = { rate: 19, net: 200, vatReason: '19:EU_SERVICE' };
        expect(ExpenseVatReasonUtilities.resolveOwedTaxes({ ...MIXED, items: [...MIXED.items ?? [], taxed] }, 2)).toEqual([
            { rate: 19, tax: 5701 },
            { rate: 7, tax: 0 }
        ]);
    });

    test('says what of the total is VAT the company deducts, and nothing owed at 0 %', () => {
        // the bill of a carrier: its fee with VAT, import VAT of 57.00 on two lines, customs duty, and solar panels at 0 %
        const carrier: Partial<Expense> = {
            currency: 'EUR',
            vatReason: { countryId: 'IE', questions: [UNTAXED] },
            items: [
                { rate: 19, net: 10 },
                { rate: 0, net: 40, vatReason: ':IMPORT_VAT' },
                { rate: 0, net: 12, vatReason: ':NONE' },
                { rate: 0, net: 17, vatReason: ':IMPORT_VAT' },
                { rate: 0, net: 5000, vatReason: '0:EU_GOODS' }
            ]
        };
        expect(ExpenseVatReasonUtilities.resolveDeductedTaxes(carrier, 2)).toEqual([{ name: 'Import VAT', tax: 5700 }]);
        expect(ExpenseVatReasonUtilities.resolveOwedTaxes(carrier, 2)).toEqual([]);
        expect(ExpenseVatReasonUtilities.toModel({ rate: 0, vatReason: '0:EU_GOODS' })).toEqual({ vatKind: 'EU_GOODS', owedRate: 0 });
        // until the answers loaded
        expect(ExpenseVatReasonUtilities.resolveDeductedTaxes({ ...carrier, vatReason: undefined }, 2)).toEqual([]);
    });

    test('drops the reason of an item the answers of another country don\'t offer', () => {
        const items: ExpenseItem[] = MIXED.items ?? [];
        const own: string[] = ['19:EU_SERVICE', '7:EU_SERVICE', ':NONE', '19:EU_SERVICE'];
        expect(resolveReasons(items, SERVICE).filter(Boolean)).toEqual(own);
        // the others start with the one that is left
        expect(resolveReasons(items, { countryId: 'DE', questions: [{ ...UNTAXED, kinds: VAT_DOMESTIC_QUESTION.kinds }] })).toEqual([':NONE', ':NONE', ':NONE', undefined, ':NONE']);
        // another country before its answers loaded
        expect(resolveReasons(items, { countryId: 'DE' }).filter(Boolean)).toEqual([]);
        // a saved expense whose answers load
        expect(resolveReasons(items, { countryId: 'IE', vatKind: 'EU_SERVICE', owedRate: 19 }).filter(Boolean)).toEqual(own);
    });

    test('gives the supplier the country the user chose for the reason', () => {
        const supplier: ExpenseSupplier = { name: 'Example Hosting Ltd.' };
        const chosen: VatReason = { countryId: 'IE', isCountryChosen: true };
        expect(ExpenseVatReasonUtilities.resolveChange({ supplier, vatReason: chosen })).toEqual({ supplier: { ...supplier, countryId: 'IE' } });
        expect(ExpenseVatReasonUtilities.resolveChange({ supplier: { ...supplier, countryId: 'IE' }, vatReason: chosen })).toEqual({});
        // the one of its VAT ID isn't chosen
        expect(ExpenseVatReasonUtilities.resolveChange({ supplier, vatReason: { countryId: 'IE' } })).toEqual({});
    });

    test('takes the reasons of an expense of the api, that of the first item for the expense', () => {
        const service: object = { rate: 0, vatKind: 'EU_SERVICE', owedRate: 19 };
        expect(ExpenseVatReasonUtilities.findReason([{}, service, { vatKind: 'NONE', owedRate: null }])).toEqual({ vatKind: 'EU_SERVICE', owedRate: 19 });
        expect(ExpenseVatReasonUtilities.findReason([{}])).toBeUndefined();
        expect(ExpenseVatReasonUtilities.fromModel(service)).toEqual({ vatReason: '19:EU_SERVICE' });
        expect(ExpenseVatReasonUtilities.fromModel({ vatKind: 'NONE', owedRate: null })).toEqual({ vatReason: ':NONE' });
        expect(ExpenseVatReasonUtilities.fromModel({})).toEqual({});
    });
});
/* eslint-enable unicorn/no-null */