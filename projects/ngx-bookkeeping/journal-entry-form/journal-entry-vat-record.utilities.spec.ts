import { describe, expect, test } from 'vitest';
import { NewVatRecordModel, PostingRulesModel, VatCase } from 'zibri-contract';

import { ACCOUNT_IDS, POSTING_RULES, VAT_ACCOUNT_IDS, VAT_PURCHASE_ACCOUNTS, VAT_STATED_KINDS, VAT_UNCHARGED_KINDS } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryVatBooks } from './journal-entry-vat-books.model';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntryVatRecordUtilities } from './journal-entry-vat-record.utilities';

const WAITING_TAX: string = 'output-tax-waiting';
const INPUT_TAX: string = 'input-tax-19';

const RULES: PostingRulesModel = {
    ...POSTING_RULES,
    outputTaxNotDueAccounts: [{ rate: 19, accountId: WAITING_TAX }, { rate: 7, accountId: WAITING_TAX }],
    inputTaxAccounts: [{ rate: 19, accountId: INPUT_TAX }]
};

const BOOKS: Pick<JournalEntryVatBooks, 'purchaseAccounts' | 'unchargedKinds' | 'statedKinds'> = {
    purchaseAccounts: VAT_PURCHASE_ACCOUNTS,
    unchargedKinds: VAT_UNCHARGED_KINDS,
    statedKinds: VAT_STATED_KINDS
};

describe('JournalEntryVatRecordUtilities', () => {
    test('names the accounts VAT is held on, each once', () => {
        expect(JournalEntryVatRecordUtilities.resolveVatAccountIds(RULES, [])).toEqual([ACCOUNT_IDS.outputTax, WAITING_TAX, INPUT_TAX]);
        expect(JournalEntryVatRecordUtilities.resolveVatAccountIds(RULES, VAT_PURCHASE_ACCOUNTS).slice(3))
            .toEqual([VAT_ACCOUNT_IDS.buyerVat, VAT_ACCOUNT_IDS.buyerInputTax, VAT_ACCOUNT_IDS.importVat]);
    });

    test('sends each record only with what its kind has, whatever the form still holds of another', () => {
        const left: Omit<JournalEntryVatRecord, 'case'> = {
            rate: 19,
            net: 1000,
            tax: 190,
            accountId: ACCOUNT_IDS.outputTax,
            due: 'DAY',
            owedOn: new Date(2026, 3, 1),
            writtenOff: true
        };
        const resolveRecord: (record: JournalEntryVatRecord) => NewVatRecordModel | undefined
            = record => JournalEntryVatRecordUtilities.resolveRecords([record], 2, BOOKS)[0];
        const owedOn: Date = new Date('2026-04-01T00:00:00.000Z');

        expect(resolveRecord({ ...left, case: VatCase.TAXED }))
            .toEqual({ case: VatCase.TAXED, rate: 19, net: '1000.00', tax: '190.00', accountId: ACCOUNT_IDS.outputTax, owedOn });
        expect(resolveRecord({ ...left, case: VatCase.TAXED, rate: 0 })).toEqual({ case: VatCase.TAXED, rate: 0, net: '1000.00', owedOn });
        expect(resolveRecord({ ...left, case: VatCase.EXEMPT })).toEqual({ case: VatCase.EXEMPT, net: '1000.00', owedOn });
        expect(resolveRecord({ ...left, case: VatCase.UNCHARGED, saleKind: 'SERVICE_TO_EU' }))
            .toEqual({ case: VatCase.UNCHARGED, kind: 'SERVICE_TO_EU', net: '1000.00', owedOn });
        expect(resolveRecord({ ...left, case: VatCase.EXEMPT, saleKind: 'SERVICE_TO_EU' })).not.toHaveProperty('kind');
        expect(resolveRecord({ ...left, case: VatCase.TRANSFER })).toEqual({ case: VatCase.TRANSFER, tax: '190.00', accountId: ACCOUNT_IDS.outputTax });
        expect(resolveRecord({ ...left, case: VatCase.NO_EFFECT })).toEqual({ case: VatCase.NO_EFFECT });
        expect(resolveRecord({ ...left, case: VatCase.INPUT_TAX, net: -1000, tax: -190, due: 'PAYMENT' })).toEqual({
            case: VatCase.INPUT_TAX,
            rate: 19,
            net: '-1000.00',
            tax: '-190.00',
            accountId: ACCOUNT_IDS.outputTax,
            // eslint-disable-next-line unicorn/no-null -- the api takes null for VAT that waits for a payment
            owedOn: null,
            writtenOff: true
        });
        expect(resolveRecord({ ...left, case: VatCase.TAXED, due: 'ENTRY' })).not.toHaveProperty('owedOn');
        // money received before the VAT is only of something sold with VAT, and paid already
        const received: Omit<JournalEntryVatRecord, 'case'> = { ...left, receivedUntaxed: true };
        expect(resolveRecord({ ...received, case: VatCase.TAXED })).toHaveProperty('receivedUntaxed', true);
        expect(resolveRecord({ ...received, case: VatCase.TAXED })).not.toHaveProperty('writtenOff');
        expect(resolveRecord({ ...received, case: VatCase.TAXED, net: -1000, tax: -190 })).toMatchObject({ writtenOff: true });
        for (const other of [
            { case: VatCase.TAXED, net: -1000, tax: -190 },
            { case: VatCase.TAXED, rate: 0 },
            { case: VatCase.INPUT_TAX },
            { case: VatCase.EXEMPT },
            { case: VatCase.TRANSFER }
        ]) {
            expect(resolveRecord({ ...received, ...other })).not.toHaveProperty('receivedUntaxed');
        }
        // what was bought is only of VAT no supplier bills
        const bought: Omit<JournalEntryVatRecord, 'case'> = { ...left, kind: 'EU_SERVICE' };
        const amounts: NewVatRecordModel = {
            case: VatCase.TAXED,
            kind: 'EU_SERVICE',
            rate: 19,
            net: '1000.00',
            tax: '190.00',
            accountId: ACCOUNT_IDS.outputTax,
            owedOn
        };
        expect(resolveRecord({ ...bought, case: VatCase.TAXED })).not.toHaveProperty('kind');
        expect(resolveRecord({ ...bought, case: 'BUYER_VAT' })).toEqual(amounts);
        expect(resolveRecord({ ...bought, case: 'BUYER_INPUT_TAX' })).toEqual({ ...amounts, case: VatCase.INPUT_TAX });
        expect(resolveRecord({ ...bought, case: 'BUYER_VAT', rate: 0 }))
            .toEqual({ case: VatCase.TAXED, kind: 'EU_SERVICE', rate: 0, net: '1000.00', owedOn });
        for (const rate of [19, 0]) {
            expect(resolveRecord({ ...bought, case: 'BUYER_INPUT_TAX', kind: 'IMPORT_VAT', rate }))
                .toEqual({ case: VatCase.INPUT_TAX, kind: 'IMPORT_VAT', tax: '190.00', accountId: ACCOUNT_IDS.outputTax, owedOn });
        }
    });

    test('names what a return states apart and the VAT ID of the customer only for what may have them', () => {
        const left: Omit<JournalEntryVatRecord, 'case'> = { rate: 19, net: 100, tax: 19, vatNumber: ' ATU12345678 ', kind: 'EU_SERVICE' };
        const resolveDetails: (record: JournalEntryVatRecord) => Pick<NewVatRecordModel, 'saleKind' | 'vatNumber'> = record => {
            const { saleKind, vatNumber }: Partial<NewVatRecordModel> = JournalEntryVatRecordUtilities.resolveRecords([record], 2, BOOKS)[0] ?? {};
            return { saleKind, vatNumber };
        };
        const digital: string = 'DIGITAL_FOR_PRIVATE_EU';
        expect(resolveDetails({ ...left, case: VatCase.TAXED, statedKind: digital })).toEqual({ saleKind: digital });
        expect(resolveDetails({ ...left, case: VatCase.EXEMPT, statedKind: 'EXEMPT_RENT' })).toEqual({ saleKind: 'EXEMPT_RENT' });
        // left over from another case
        expect(resolveDetails({ ...left, case: VatCase.EXEMPT, statedKind: digital })).toEqual({});
        expect(resolveDetails({ ...left, case: VatCase.INPUT_TAX, statedKind: digital })).toEqual({});
        expect(resolveDetails({ ...left, case: 'BUYER_VAT', statedKind: digital })).toEqual({});

        for (const saleKind of ['SERVICE_TO_EU', 'GOODS_TO_EU']) {
            expect(resolveDetails({ ...left, case: VatCase.UNCHARGED, saleKind, statedKind: digital })).toEqual({ vatNumber: 'ATU12345678' });
            expect(resolveDetails({ ...left, case: VatCase.UNCHARGED, saleKind, vatNumber: '  ' })).toEqual({});
            expect(resolveDetails({ ...left, case: VatCase.EXEMPT, saleKind })).toEqual({});
        }
        expect(resolveDetails({ ...left, case: VatCase.UNCHARGED, saleKind: 'OUTSIDE_EU' })).toEqual({});
    });
});