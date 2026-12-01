import { describe, expect, test } from 'vitest';

import { INVOICE_PAYMENT, MATCHES, PARTIAL_PAYMENT, RENT, SHORT_PAYMENT } from '../fixtures/bank.fixtures';
import { BankMatchUtilities } from './bank-match.utilities';

describe('BankMatchUtilities', () => {
    test('leaves open what the matches of a transaction don\'t match, a reversal opening it again', () => {
        expect(BankMatchUtilities.resolveOpenAmount(INVOICE_PAYMENT, [])).toBe('1190.00');
        expect(BankMatchUtilities.resolveOpenAmount(PARTIAL_PAYMENT, MATCHES[PARTIAL_PAYMENT.id] ?? [])).toBe('300.00');
        // money paid is open by its amount without the sign
        expect(BankMatchUtilities.resolveOpenAmount(RENT, MATCHES[RENT.id] ?? [])).toBe('850.00');
        // the payment difference is the invoice's, not the transaction's
        expect(BankMatchUtilities.resolveOpenAmount(SHORT_PAYMENT, MATCHES[SHORT_PAYMENT.id] ?? [])).toBe('0.00');
    });
});