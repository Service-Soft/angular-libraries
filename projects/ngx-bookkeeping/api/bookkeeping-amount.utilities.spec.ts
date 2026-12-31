import { describe, expect, test } from 'vitest';

import { BookkeepingAmountUtilities } from './bookkeeping-amount.utilities';

describe('BookkeepingAmountUtilities', () => {
    test('writes the decimal strings of the api in the language of the app with the currency of the books', () => {
        const euro: Intl.NumberFormat = BookkeepingAmountUtilities.resolveFormat('EUR', 'en-US');

        expect(BookkeepingAmountUtilities.format('1190', euro)).toBe('€1,190.00');
        expect(BookkeepingAmountUtilities.format('-350.5', euro)).toBe('-€350.50');
        expect(BookkeepingAmountUtilities.format('1190', BookkeepingAmountUtilities.resolveFormat('JPY', 'en-US'))).toBe('¥1,190');
    });

    test('adds up amounts in minor units without the rounding errors of decimals', () => {
        const fractionDigits: number = BookkeepingAmountUtilities.resolveFractionDigits(BookkeepingAmountUtilities.resolveFormat('EUR', 'de'));
        const sum: number = [0.1, 0.2].reduce((total, amount) => total + BookkeepingAmountUtilities.resolveMinorUnits(amount, fractionDigits), 0);

        expect(fractionDigits).toBe(2);
        expect(sum).toBe(30);
        expect(BookkeepingAmountUtilities.resolveDecimal(sum, fractionDigits)).toBe('0.30');
        expect(BookkeepingAmountUtilities.resolveDecimal(119_000, 2)).toBe('1190.00');
    });

    test('adds up decimal strings of the api without the rounding errors of decimals', () => {
        expect(BookkeepingAmountUtilities.resolveSum(['3000.00', '-600.00'], 2)).toBe('2400.00');
        expect(BookkeepingAmountUtilities.resolveSum(['0.1', '0.2'], 2)).toBe('0.30');
        expect(BookkeepingAmountUtilities.resolveSum(['600.00', '-600.00'], 2)).toBe('0.00');
        expect(BookkeepingAmountUtilities.resolveSum([], 2)).toBe('0.00');
    });

    test('tells the sign of an amount of the api', () => {
        expect(BookkeepingAmountUtilities.isNegative('-190')).toBe(true);
        expect(BookkeepingAmountUtilities.isNegative('190')).toBe(false);
        expect(BookkeepingAmountUtilities.isZero('0.00')).toBe(true);
        expect(BookkeepingAmountUtilities.getAbsolute('-190')).toBe('190');
        expect(BookkeepingAmountUtilities.getAbsolute('190')).toBe('190');
    });
});