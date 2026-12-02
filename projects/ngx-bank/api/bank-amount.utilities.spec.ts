import { describe, expect, test } from 'vitest';

import { BankAmountUtilities } from './bank-amount.utilities';

describe('BankAmountUtilities', () => {
    test('writes the decimal strings of the api in the language of the app with the currency of the account', () => {
        expect(BankAmountUtilities.format('1190', BankAmountUtilities.resolveFormat('EUR', 'en-US'))).toBe('€1,190.00');
        expect(BankAmountUtilities.format('-9.9', BankAmountUtilities.resolveFormat('EUR', 'en-US'))).toBe('-€9.90');
        expect(BankAmountUtilities.format('1190', BankAmountUtilities.resolveFormat('JPY', 'en-US'))).toBe('¥1,190');
    });

    test('adds up amounts in minor units without the rounding errors of decimals', () => {
        const fractionDigits: number = BankAmountUtilities.resolveFractionDigits('EUR');
        const sum: number = ['0.1', '0.2'].reduce((total, amount) => total + BankAmountUtilities.resolveMinorUnits(amount, fractionDigits), 0);

        expect(fractionDigits).toBe(2);
        expect(BankAmountUtilities.resolveFractionDigits('JPY')).toBe(0);
        expect(BankAmountUtilities.resolveDecimal(sum, fractionDigits)).toBe('0.30');
        expect(BankAmountUtilities.resolveMinorUnits(12.3, fractionDigits)).toBe(1230);
        expect(BankAmountUtilities.getAbsolute('-9.9')).toBe('9.9');
    });

    test('gives what is open the sign of its transaction, and nothing open none', () => {
        expect(BankAmountUtilities.getSigned('850', '-850')).toBe('-850');
        expect(BankAmountUtilities.getSigned('300', '800')).toBe('300');
        expect(BankAmountUtilities.getSigned('0.00', '-850')).toBe('0.00');
    });
});