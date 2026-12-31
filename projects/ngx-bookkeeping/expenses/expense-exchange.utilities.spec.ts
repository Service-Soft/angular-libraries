import { describe, expect, test } from 'vitest';

import { ExpenseExchangeUtilities } from './expense-exchange.utilities';
import { Expense } from './expense.entity';

describe('ExpenseExchangeUtilities', () => {
    test.each<[string, Partial<Expense>, string | undefined]>([
        ['the document before what it is for ends', { performanceStart: new Date(2026, 3, 1), performanceEnd: new Date(2026, 3, 30) }, '2026-04-10'],
        ['what it is for, done before', { performanceStart: new Date(2026, 2, 1), performanceEnd: new Date(2026, 2, 31) }, '2026-03-31'],
        ['what it is for, done on one day', { performanceStart: new Date(2026, 3, 9) }, '2026-04-09'],
        ['the document alone', {}, '2026-04-10'],
        ['no document yet', { documentDate: undefined, performanceStart: new Date(2026, 3, 9) }, undefined]
    ])('converts at the rate of the day of %s', (_, values, day) => {
        const resolved: Date | undefined = ExpenseExchangeUtilities.resolveDay({ documentDate: new Date(2026, 3, 10), ...values });
        expect(resolved?.toISOString().slice(0, 10)).toBe(day);
    });

    test('converts only another currency than the one of the books, once both are known', () => {
        expect(ExpenseExchangeUtilities.isConverted({ currency: 'USD', booksCurrency: 'EUR' })).toBe(true);
        expect(ExpenseExchangeUtilities.isConverted({ currency: 'EUR', booksCurrency: 'EUR' })).toBe(false);
        expect(ExpenseExchangeUtilities.isConverted({ currency: 'USD' })).toBe(false);
        expect(ExpenseExchangeUtilities.isConverted({ booksCurrency: 'EUR' })).toBe(false);
    });

    test('rounds the amounts to the decimals of the currency chosen, and drops the rate of the one before', () => {
        const change: Partial<Expense> = ExpenseExchangeUtilities.resolveCurrencyChange({
            currency: 'JPY',
            exchangeRate: 1.2,
            items: [{ rate: 10, net: 1005 }]
        });

        // 10 % of 1005 are 100.5
        expect(change.items).toMatchObject([{ net: 1005, tax: 101, gross: 1106 }]);
        expect(change).toHaveProperty('exchangeRate', undefined);
        // (1005 + 101) / 160 = 6.9125
        expect(ExpenseExchangeUtilities.resolveTotal({ currency: 'JPY', totals: change.totals ?? [] }, 160)).toBe(6.9125);
    });
});
