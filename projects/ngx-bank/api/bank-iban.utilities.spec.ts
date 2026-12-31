import { describe, expect, test } from 'vitest';

import { createCamt } from '../fixtures/bank.fixtures';
import { BankIbanUtilities } from './bank-iban.utilities';

describe('BankIbanUtilities', () => {
    test('writes an IBAN as the api stores it, and in groups of four as it is printed', () => {
        expect(BankIbanUtilities.normalize(' de89 3704 0044 0532 0130 00 ')).toBe('DE89370400440532013000');
        expect(BankIbanUtilities.format('DE89370400440532013000')).toBe('DE89 3704 0044 0532 0130 00');
        expect(BankIbanUtilities.format('AT611904300234573201')).toBe('AT61 1904 3002 3457 3201');
    });

    test('accepts IBANs whose check digits are right, in any spacing and case', () => {
        expect(BankIbanUtilities.isValid('DE89 3704 0044 0532 0130 00')).toBe(true);
        expect(BankIbanUtilities.isValid('de02120300000000202051')).toBe(true);
        expect(BankIbanUtilities.isValid('AT611904300234573201')).toBe(true);
    });

    test('refuses an IBAN with a typing error, and what is no IBAN at all', () => {
        // two digits swapped
        expect(BankIbanUtilities.isValid('DE89 3704 0044 0532 0103 00')).toBe(false);
        expect(BankIbanUtilities.isValid('DE88 3704 0044 0532 0130 00')).toBe(false);
        expect(BankIbanUtilities.isValid('DE89')).toBe(false);
        expect(BankIbanUtilities.isValid('1234 5678 9012 3456 78')).toBe(false);
        expect(BankIbanUtilities.isValid('DE89 3704 0044 0532 0130 0!')).toBe(false);
    });

    test('finds the IBANs of the accounts of the statements of a CAMT.053 file, each once, not of their counterparties', () => {
        expect(BankIbanUtilities.findInCamt(createCamt('de89 3704 0044 0532 0130 00', 'DE02120300000000202051', 'DE89370400440532013000')))
            .toEqual(['DE89370400440532013000', 'DE02120300000000202051']);
        expect(BankIbanUtilities.findInCamt('<Document/>')).toEqual([]);
        expect(BankIbanUtilities.findInCamt('no xml')).toEqual([]);
    });
});