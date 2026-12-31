import { describe, expect, test } from 'vitest';

import { INVOICE_PAYMENT, MATCHES, PARTIAL_PAYMENT, RENT, RENT_EXPENSE, SHORT_PAYMENT, SOFTWARE_EXPENSE } from '../fixtures/bank.fixtures';
import { BankMatchPayment } from './bank-match-payment.model';
import { BankMatchUtilities } from './bank-match.utilities';

// what the bank took, without what it says was paid
const PAYMENT: BankMatchPayment = { currency: 'EUR', amount: '87.5', instructedAmount: undefined, instructedCurrency: undefined };

describe('BankMatchUtilities', () => {
    test('leaves open what the matches of a transaction don\'t match, a reversal opening it again', () => {
        expect(BankMatchUtilities.resolveOpenAmount(INVOICE_PAYMENT, [])).toBe('1190.00');
        expect(BankMatchUtilities.resolveOpenAmount(PARTIAL_PAYMENT, MATCHES[PARTIAL_PAYMENT.id] ?? [])).toBe('300.00');
        // money paid is open by its amount without the sign
        expect(BankMatchUtilities.resolveOpenAmount(RENT, MATCHES[RENT.id] ?? [])).toBe('850.00');
        // the payment difference is the invoice's, not the transaction's
        expect(BankMatchUtilities.resolveOpenAmount(SHORT_PAYMENT, MATCHES[SHORT_PAYMENT.id] ?? [])).toBe('0.00');
    });

    test('converts nothing of an expense in the currency of the payment', () => {
        expect(BankMatchUtilities.resolveConversion(PAYMENT, RENT_EXPENSE)).toBeUndefined();
    });

    test.each<[string, Partial<BankMatchPayment>, string | undefined]>([
        ['what the bank says was paid', { instructedAmount: '40', instructedCurrency: 'USD' }, '40.00'],
        ['the whole expense where the bank says so', { instructedAmount: '100', instructedCurrency: 'USD' }, '100.00'],
        ['nothing where more was paid than the expense', { instructedAmount: '100.01', instructedCurrency: 'USD' }, undefined],
        ['the whole expense for about what it is at its rate', {}, '100.00'],
        // 90.51 euro are 104.99 US dollars at 1.16, 90.52 are 105.00 and 90.53 are 105.01
        ['the whole expense up to 5 % more', { amount: '90.52' }, '100.00'],
        ['nothing for more than 5 % more', { amount: '90.53' }, undefined],
        ['nothing for more than 5 % less', { amount: '81.89' }, undefined],
        ['nothing by an amount in a third currency', { amount: '50', instructedAmount: '100', instructedCurrency: 'GBP' }, undefined]
    ])('proposes %s', (_, payment, amount) => {
        expect(BankMatchUtilities.resolveConversion({ ...PAYMENT, ...payment }, SOFTWARE_EXPENSE))
            .toEqual({ currency: 'USD', rate: '1.16', amount });
    });

    test('proposes nothing for an expense without a rate, but for what the bank says', () => {
        // eslint-disable-next-line unicorn/no-null -- the api answers null for a draft
        const draft: typeof SOFTWARE_EXPENSE = { ...SOFTWARE_EXPENSE, exchange: null };
        expect(BankMatchUtilities.resolveConversion(PAYMENT, draft)).toEqual({ currency: 'USD', rate: undefined, amount: undefined });
        expect(BankMatchUtilities.resolveConversion({ ...PAYMENT, instructedAmount: '100', instructedCurrency: 'USD' }, draft)?.amount).toBe('100.00');
    });
});