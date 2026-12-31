import { describe, expect, test } from 'vitest';
import { ExpenseItemModel, ExpenseTaxTotalModel } from 'zibri-contract';

import { type ExpenseItem } from './expense-item.model';
import { ExpenseItemUtilities } from './expense-item.utilities';
import { type ExpenseTaxTotal } from './expense-tax-total.model';
import { type Expense } from './expense.entity';

type Resolved = {
    /**
     * The net, the VAT and the gross of each item.
     */
    items: string[],
    /**
     * The rate, the net, and the VAT worked out or stated of each rate.
     */
    totals: string[]
};

function describeItems(items: ExpenseItem[]): string[] {
    return items.map(({ net, tax, gross }) => [net, tax, gross].map(amount => amount?.toFixed(2) ?? '-').join(' '));
}

function describeTotals(totals: ExpenseTaxTotal[]): string[] {
    return totals.map(({ rate, net, tax, calculatedTax }) => [
        rate,
        net.toFixed(2),
        calculatedTax?.toFixed(2) ?? '-',
        ...tax == undefined ? [] : [`stated ${tax.toFixed(2)}`]
    ].join(' '));
}

function change(items: ExpenseItem[], more: Partial<Expense> = {}): Resolved {
    const { items: changed, totals } = ExpenseItemUtilities.resolveChange({ currency: 'EUR', items, ...more });
    return { items: describeItems(changed), totals: describeTotals(totals) };
}

function resolveAmount(rate: number, net: string, tax: string, more: Partial<ExpenseItemModel> = {}): ExpenseItemModel {
    return { rate, net, tax, ...more };
}

describe('ExpenseItemUtilities', () => {
    test('works out the VAT and the gross of an item typed by its net, and the net of one typed by its gross', () => {
        expect(change([{ rate: 19, net: 10.5 }])).toEqual({ items: ['10.50 2.00 12.50'], totals: ['19 10.50 2.00'] });
        expect(change([{ rate: 19, gross: 11.9 }])).toEqual({ items: ['10.00 1.90 11.90'], totals: ['19 10.00 1.90'] });
        expect(change([{ rate: 0, gross: 8 }])).toEqual({ items: ['8.00 0.00 8.00'], totals: ['0 8.00 0.00'] });
    });

    test('adds up the items of a rate like an invoice does, the VAT of the sum of their nets', () => {
        // each has 0.0057 of VAT, and all of them 0.0171
        expect(change([{ rate: 19, net: 0.03 }, { rate: 19, net: 0.03 }, { rate: 7, net: 50 }, { rate: 19, net: 0.03 }])).toEqual({
            items: ['0.03 0.01 0.04', '0.03 0.01 0.04', '50.00 3.50 53.50', '0.03 0.01 0.04'],
            totals: ['19 0.09 0.02', '7 50.00 3.50']
        });
    });

    test('adds up items typed by their gross to exactly what a receipt states', () => {
        // 2.97 with VAT are 2.4958 before tax, while three times 0.99 are 0.8319
        expect(change([{ rate: 19, gross: 0.99 }, { rate: 19, gross: 0.99 }, { rate: 19, gross: 0.99 }])).toEqual({
            items: ['0.83 0.16 0.99', '0.83 0.16 0.99', '0.84 0.15 0.99'],
            totals: ['19 2.50 0.47']
        });
        expect(change([{ rate: 19, net: 100 }, { rate: 19, gross: 11.9 }]).totals).toEqual(['19 110.00 20.90']);
    });

    test('takes a discount off', () => {
        expect(change([{ rate: 19, net: 110 }, { rate: 19, net: -10 }])).toEqual({
            items: ['110.00 20.90 130.90', '-10.00 -1.90 -11.90'],
            totals: ['19 100.00 19.00']
        });
    });

    test('keeps the amount the user typed last when another value changes', () => {
        const [byGross] = ExpenseItemUtilities.resolveChange({ currency: 'EUR', items: [{ rate: 19, gross: 11.9 }] }).items;
        const [byNet] = ExpenseItemUtilities.resolveChange({ currency: 'EUR', items: [{ rate: 19, net: 10 }] }).items;
        // 11.90 / 1.07 = 11.1215
        expect(change([{ ...byGross, rate: 7 }]).items).toEqual(['11.12 0.78 11.90']);
        expect(change([{ ...byNet, rate: 7 }]).items).toEqual(['10.00 0.70 10.70']);
        expect(change([{ ...byGross, net: 20 }]).items).toEqual(['20.00 3.80 23.80']);
        expect(change([{ ...byNet, gross: 23.8 }]).items).toEqual(['20.00 3.80 23.80']);
    });

    test('empties what was worked out when the user empties what it came from', () => {
        const [item] = ExpenseItemUtilities.resolveChange({ currency: 'EUR', items: [{ rate: 19, gross: 11.9 }] }).items;
        expect(change([{ ...item, gross: undefined }])).toEqual({ items: ['- - -'], totals: ['19 0.00 0.00'] });
        expect(change([{ ...item, net: undefined }]).items).toEqual(['- - -']);
        expect(change([{ ...item, rate: undefined }])).toEqual({ items: ['- - 11.90'], totals: [] });
        expect(change([{}])).toEqual({ items: ['- - -'], totals: [] });
    });

    test('takes the VAT the document states, which leaves the net of an invoice and what was paid of a receipt', () => {
        const stated: (tax: number, taxDiffers?: boolean) => Partial<Expense> = (tax, taxDiffers = true) => ({
            taxDiffers,
            totals: [{ rate: 19, net: 0, tax }]
        });
        expect(change([{ rate: 19, net: 100 }], stated(19.02))).toEqual({ items: ['100.00 19.00 119.00'], totals: ['19 100.00 19.00 stated 19.02'] });
        expect(change([{ rate: 19, gross: 11.9 }, { rate: 19, gross: 119 }], stated(20.92))).toEqual({
            items: ['10.00 1.90 11.90', '99.98 19.02 119.00'],
            totals: ['19 109.98 20.90 stated 20.92']
        });
        expect(change([{ rate: 19, net: 100 }], stated(19.02, false)).totals).toEqual(['19 100.00 19.00']);
    });

    test('works in the units of a currency without decimals', () => {
        // 10 % of 105 yen are 10.5
        expect(change([{ rate: 10, net: 105 }], { currency: 'JPY' }).items).toEqual(['105.00 11.00 116.00']);
        expect(change([{ rate: 10, gross: 1100 }], { currency: 'JPY' }).items).toEqual(['1000.00 100.00 1100.00']);
    });

    describe('of an expense of the api', () => {
        function load(totals: ExpenseTaxTotalModel[], items?: ExpenseItemModel[]): Resolved & { byGross: boolean[], taxDiffers: boolean } {
            const values: ReturnType<typeof ExpenseItemUtilities.resolveValues> = ExpenseItemUtilities
                .resolveValues({ currency: 'EUR', totals, items });
            return {
                items: describeItems(values.items ?? []),
                totals: describeTotals(values.totals ?? []),
                byGross: (values.items ?? []).map(({ isByGross }) => isByGross === true),
                taxDiffers: values.taxDiffers === true
            };
        }

        test('shows one item for each rate of an expense without items', () => {
            expect(load([{ rate: 19, net: '100', tax: '19' }, { rate: 7, net: '50', tax: '3.5' }])).toEqual({
                items: ['100.00 19.00 119.00', '50.00 3.50 53.50'],
                totals: ['19 100.00 19.00', '7 50.00 3.50'],
                byGross: [false, false],
                taxDiffers: false
            });
        });

        test('knows the items that were typed by their gross, and shows their amounts again', () => {
            const items: ExpenseItemModel[] = [resolveAmount(19, '0.83', '0.16'), resolveAmount(19, '0.83', '0.16'), resolveAmount(19, '0.84', '0.15')];
            expect(load([{ rate: 19, net: '2.50', tax: '0.47' }], items)).toEqual({
                items: ['0.83 0.16 0.99', '0.83 0.16 0.99', '0.84 0.15 0.99'],
                totals: ['19 2.50 0.47'],
                byGross: [true, true, true],
                taxDiffers: false
            });
        });

        test('shows VAT that neither explains as the one the document states', () => {
            expect(load([{ rate: 19, net: '20', tax: '3.85' }])).toEqual({
                items: ['20.00 3.80 23.80'],
                totals: ['19 20.00 3.80 stated 3.85'],
                byGross: [false],
                taxDiffers: true
            });
        });

        test('shows the amounts without VAT of several reasons as one rate, and each item with its reason', () => {
            const totals: ExpenseTaxTotalModel[] = [
                { rate: 0, net: '100', tax: '0', vatKind: 'EU_SERVICE', owedRate: 19 },
                { rate: 0, net: '80', tax: '0', vatKind: 'NONE' }
            ];
            expect(load(totals)).toEqual({
                items: ['100.00 0.00 100.00', '80.00 0.00 80.00'],
                totals: ['0 180.00 0.00'],
                byGross: [false, false],
                taxDiffers: false
            });
            const { items, vatReason } = ExpenseItemUtilities.resolveValues({ currency: 'EUR', totals });
            expect(vatReason).toEqual({ vatKind: 'EU_SERVICE', owedRate: 19 });
            expect(items?.map(item => item.vatReason)).toEqual(['19:EU_SERVICE', ':NONE']);
        });

        test('shows the accounts of the items once one is on another than the expense', () => {
            const resolve: (accountId?: string) => (string | boolean | undefined)[] = accountId => {
                const { items, accountsDiffer } = ExpenseItemUtilities.resolveValues({
                    currency: 'EUR',
                    accountId: 'office',
                    totals: [{ rate: 19, net: '100', tax: '19' }],
                    items: [resolveAmount(19, '100', '19', { accountId })]
                });
                return [accountsDiffer, items?.[0]?.accountId];
            };
            expect([resolve(), resolve('office'), resolve('books')]).toEqual([[false, undefined], [false, undefined], [true, 'books']]);
        });
    });

    test('sends an item with the VAT of its net, which one typed by its gross is a cent off at most', () => {
        const toModel: (item: ExpenseItem, tax?: number) => ExpenseItemModel | undefined = (item, tax) => {
            const { items } = ExpenseItemUtilities.resolveChange({
                currency: 'EUR',
                items: [item],
                ...tax == undefined ? {} : { taxDiffers: true, totals: [{ rate: 19, net: 0, tax }] }
            });
            return items[0] && ExpenseItemUtilities.toModel(items[0], 2);
        };
        /* eslint-disable unicorn/no-null -- the api takes null for no description, and for the account of the expense */
        expect(toModel({ rate: 19, net: 10.5, description: ' Paper ', accountId: 'books' }))
            .toEqual({ description: 'Paper', rate: 19, net: '10.50', tax: '2.00', accountId: 'books' });
        // 1.22 with VAT are 1.03, whose 0.1957 are 0.20
        expect(toModel({ rate: 19, gross: 1.22, description: '  ' })).toEqual({ description: null, rate: 19, net: '1.03', tax: '0.19', accountId: null });
        // 9.95 x 19 % = 1.8905
        expect(toModel({ rate: 19, gross: 11.9 }, 1.95)).toMatchObject({ net: '9.95', tax: '1.90' });
        /* eslint-enable unicorn/no-null */
    });

    test('puts the items on the account of the expense again once they no longer differ, and names each account once', () => {
        const items: ExpenseItem[] = [{ rate: 19, accountId: 'books' }, { rate: 7 }, { rate: 0, accountId: 'books' }];
        expect(ExpenseItemUtilities.resolveAccountIds({ accountId: 'office', items })).toEqual(['books', 'office']);
        expect(ExpenseItemUtilities.resolveAccountIds({ accountId: 'office', items: [] })).toEqual(['office']);
        expect(ExpenseItemUtilities.resolveAccountsChange({ accountsDiffer: true, items })).toEqual({});
        expect(ExpenseItemUtilities.resolveAccountsChange({ accountsDiffer: false, items }).items?.map(({ accountId }) => accountId))
            .toEqual([undefined, undefined, undefined]);
    });
});