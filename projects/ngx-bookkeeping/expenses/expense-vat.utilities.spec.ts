import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BookkeepingVatMethodModel, VatMethod } from 'zibri-contract';

import { VAT_EU_QUESTION } from '../fixtures/bookkeeping.fixtures';
import { ExpenseVatUtilities } from './expense-vat.utilities';
import { Expense } from './expense.entity';

const SINCE_MARCH: BookkeepingVatMethodModel = { method: VatMethod.INVOICED, validFrom: new Date('2026-03-01T00:00:00.000Z') };

// an expense with 19 % of VAT of books with a VAT method since March 2026
function expenseOf(documentDate: Date, values: Partial<Expense> = {}): Partial<Expense> {
    return { currency: 'EUR', vatMethods: [SINCE_MARCH], documentDate, totals: [{ rate: 19, net: 100 }], ...values };
}

const MARCH: Date = new Date(2026, 2, 31);
const APRIL: Date = new Date(2026, 3, 1);
const FEBRUARY: Date = new Date(2026, 1, 28);

describe('ExpenseVatUtilities', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 3, 10, 12) });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('asks for the day a document of an earlier month was received', () => {
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH))).toBe(true);
        expect(ExpenseVatUtilities.isReceivedOnRequired(expenseOf(MARCH))).toBe(true);
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(APRIL))).toBe(false);
        expect(ExpenseVatUtilities.isReceivedOnRequired(expenseOf(APRIL))).toBe(false);
    });

    test.each<[string, Partial<Expense>, boolean]>([
        ['a year', { performanceEnd: new Date(2027, 1, 28) }, false],
        ['a year and a day', { performanceEnd: new Date(2027, 2, 1) }, true],
        ['one day', { performanceEnd: undefined }, false],
        ['no first day', { performanceStart: undefined }, false],
        ['something that is never asked about', { items: [{ rate: 0, vatReason: ':NONE' }] }, false],
        ['one of several items', { items: [{ rate: 0, vatReason: ':NONE' }, { rate: 0, vatReason: '7:EU_SERVICE' }] }, true],
        ['a reason that isn\'t said yet', { items: [{ rate: 0 }] }, false],
        ['no items', { items: undefined }, false]
    ])('asks how a service was supplied by its period: %s', (_, values, isAsked) => {
        expect(ExpenseVatUtilities.isContinuityAsked({
            performanceStart: new Date(2026, 2, 1),
            performanceEnd: new Date(2027, 11, 31),
            items: [{ rate: 0, vatReason: '19:EU_SERVICE' }],
            vatReason: { countryId: 'IE', questions: [{ rate: 0, isAsked: true, kinds: VAT_EU_QUESTION.kinds }] },
            ...values
        })).toBe(isAsked);
    });

    test('asks nothing for an expense without VAT, or of books without a VAT method', () => {
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH, { totals: [{ rate: 0, net: 100 }] }))).toBe(false);
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH, { totals: [{ rate: 19, net: 100, tax: 0 }] }))).toBe(false);
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH, { vatMethods: [] }))).toBe(false);
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH, { vatMethods: undefined }))).toBe(false);
    });

    test('keeps showing a day that is there, which is only needed where it decides something', () => {
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(APRIL, { receivedOn: APRIL }))).toBe(true);
        expect(ExpenseVatUtilities.isReceivedOnRequired(expenseOf(APRIL, { receivedOn: APRIL }))).toBe(false);
        // the day that is there doesn't turn a needed one into an optional one
        expect(ExpenseVatUtilities.isReceivedOnRequired(expenseOf(MARCH, { receivedOn: APRIL }))).toBe(true);
    });

    test('offers the day where only the api knows whether it is needed', () => {
        // the document was there at the latest when its file was uploaded, which only the api knows
        const kept: Partial<Expense> = expenseOf(MARCH, { receiptId: 'receipt', receipt: { name: 'a.pdf', mimeType: '', size: 0 } });
        expect(ExpenseVatUtilities.isReceivedOnShown(kept)).toBe(true);
        expect(ExpenseVatUtilities.isReceivedOnRequired(kept)).toBe(false);
        expect(ExpenseVatUtilities.isReceivedOnRequired({ ...kept, receipt: new File([''], 'b.pdf') })).toBe(true);
        // a document from before the VAT method may be of a return the books don't have
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(FEBRUARY))).toBe(true);
        expect(ExpenseVatUtilities.isReceivedOnRequired(expenseOf(FEBRUARY))).toBe(false);
    });

    test('asks nothing about a document from before the VAT method for a company that charged no VAT then', () => {
        const vatMethods: BookkeepingVatMethodModel[] = [{ ...SINCE_MARCH, before: VatMethod.NO_VAT }];
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(FEBRUARY, { vatMethods }))).toBe(false);
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH, { vatMethods }))).toBe(true);
    });

    test('asks nothing about what was done while the company charged no VAT, whenever the document came', () => {
        const before: BookkeepingVatMethodModel[] = [{ ...SINCE_MARCH, before: VatMethod.NO_VAT }];
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH, { vatMethods: before, performanceStart: FEBRUARY }))).toBe(false);
        // the last day of the work decides
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH, { vatMethods: before, performanceStart: FEBRUARY, performanceEnd: MARCH }))).toBe(true);

        const until: BookkeepingVatMethodModel[] = [
            { method: VatMethod.INVOICED, validFrom: new Date('2025-01-01T00:00:00.000Z') },
            { method: VatMethod.NO_VAT, validFrom: new Date('2026-03-01T00:00:00.000Z') }
        ];
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH, { vatMethods: until }))).toBe(false);
        expect(ExpenseVatUtilities.isReceivedOnRequired(expenseOf(MARCH, { vatMethods: until }))).toBe(false);
        expect(ExpenseVatUtilities.isReceivedOnShown(expenseOf(MARCH, { vatMethods: until, performanceStart: FEBRUARY }))).toBe(true);
    });
});
