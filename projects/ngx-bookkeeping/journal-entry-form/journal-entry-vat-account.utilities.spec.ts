import { describe, expect, test } from 'vitest';
import { PostingRulesModel, VatCase } from 'zibri-contract';

import { POSTING_RULES, VAT_ACCOUNT_IDS, VAT_PURCHASE_ACCOUNTS } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryVatAccount } from './journal-entry-vat-account.model';
import { JournalEntryVatAccountUtilities } from './journal-entry-vat-account.utilities';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';

const OUTPUT_19: string = 'output-19';
const OUTPUT_7: string = 'output-7';
const WAITING_19: string = 'waiting-19';
const INPUT_19: string = 'input-19';
const INPUT_7: string = 'input-7';
const { buyerVat, buyerInputTax, importVat } = VAT_ACCOUNT_IDS;

// VAT that waits has an account of its own at 19 %, not at 7 %, and none for what is bought
const RULES: PostingRulesModel = {
    ...POSTING_RULES,
    outputTaxAccounts: [{ rate: 19, accountId: OUTPUT_19 }, { rate: 7, accountId: OUTPUT_7 }],
    outputTaxNotDueAccounts: [{ rate: 19, accountId: WAITING_19 }],
    inputTaxAccounts: [{ rate: 19, accountId: INPUT_19 }, { rate: 7, accountId: INPUT_7 }]
};

function resolve(record: Partial<JournalEntryVatRecord>, rulesOfDay: PostingRulesModel | undefined = RULES): string[] {
    const accounts: JournalEntryVatAccount[] = JournalEntryVatAccountUtilities.resolveAccounts(RULES, rulesOfDay, VAT_PURCHASE_ACCOUNTS);
    return JournalEntryVatAccountUtilities.resolveFittingIds(record, accounts);
}

describe('JournalEntryVatAccountUtilities', () => {
    test.each<[string, Partial<JournalEntryVatRecord>, string[]]>([
        ['something sold', { case: VatCase.TAXED }, [OUTPUT_19, OUTPUT_7, WAITING_19]],
        ['something sold at 19 %', { case: VatCase.TAXED, rate: 19, due: 'ENTRY' }, [OUTPUT_19, WAITING_19]],
        ['something sold at 7 %', { case: VatCase.TAXED, rate: 7, due: 'ENTRY' }, [OUTPUT_7]],
        ['something sold at a rate no account is for', { case: VatCase.TAXED, rate: 16, due: 'ENTRY' }, []],
        ['VAT owed on a day', { case: VatCase.TAXED, rate: 19, due: 'DAY' }, [OUTPUT_19]],
        ['VAT that waits', { case: VatCase.TAXED, rate: 19, tax: 19, due: 'PAYMENT' }, [WAITING_19]],
        ['VAT that waits, without an account for it at that rate', { case: VatCase.TAXED, rate: 7, tax: 7, due: 'PAYMENT' }, [OUTPUT_7]],
        ['VAT that waited and is taken back', { case: VatCase.TAXED, rate: 19, tax: -19, due: 'PAYMENT' }, [OUTPUT_19, WAITING_19]],
        ['something bought', { case: VatCase.INPUT_TAX, rate: 19, due: 'ENTRY' }, [INPUT_19]],
        ['input tax that waits, without an account for it', { case: VatCase.INPUT_TAX, rate: 7, tax: 7, due: 'PAYMENT' }, [INPUT_7]],
        ['VAT the company owes itself', { case: 'BUYER_VAT', kind: 'EU_SERVICE', rate: 19 }, [buyerVat]],
        ['its input tax', { case: 'BUYER_INPUT_TAX', kind: 'EU_SERVICE', rate: 19 }, [buyerInputTax]],
        ['input tax of what is still open', { case: 'BUYER_INPUT_TAX' }, [buyerInputTax, importVat]],
        ['VAT of another rate the company owes itself', { case: 'BUYER_VAT', kind: 'EU_SERVICE', rate: 7 }, []],
        // a rate the form still holds of something else doesn't matter
        ['import VAT', { case: 'BUYER_INPUT_TAX', kind: 'IMPORT_VAT', rate: 7 }, [importVat]],
        [
            'VAT that is moved',
            { case: VatCase.TRANSFER, rate: 7 },
            [OUTPUT_19, OUTPUT_7, WAITING_19, INPUT_19, INPUT_7, buyerVat, buyerInputTax, importVat]
        ]
    ])('offers the accounts that fit: %s', (_, record, ids) => {
        expect(resolve(record)).toEqual(ids);
    });

    test('offers the account of VAT owed for what waits by the rules of the day, and for a posted entry', () => {
        const record: Partial<JournalEntryVatRecord> = { case: VatCase.TAXED, rate: 19, tax: 19, due: 'PAYMENT' };
        // another fiscal year has the account for what waits
        expect(resolve(record, { ...RULES, outputTaxNotDueAccounts: [] })).toEqual([OUTPUT_19, WAITING_19]);
        const accounts: JournalEntryVatAccount[] = JournalEntryVatAccountUtilities.resolveAccounts(RULES, undefined, []);
        expect(JournalEntryVatAccountUtilities.resolveFittingIds(record, accounts)).toEqual([OUTPUT_19, WAITING_19]);
    });
});
