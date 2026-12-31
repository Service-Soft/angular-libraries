import { describe, expect, test } from 'vitest';
import { BookkeepingVatMethodModel, VatMethod } from 'zibri-contract';

import { BookkeepingVatMethodUtilities } from './bookkeeping-vat-method.utilities';

function day(value: string): Date {
    return new Date(`${value}T00:00:00.000Z`);
}

const { NO_VAT, INVOICED, RECEIVED } = VatMethod;

// a small business that started to charge VAT, changed how it is owed and became one again, in no order
const METHODS: BookkeepingVatMethodModel[] = [
    { method: RECEIVED, validFrom: day('2028-01-01') },
    { method: INVOICED, validFrom: day('2027-07-01'), before: NO_VAT },
    { method: NO_VAT, validFrom: day('2029-01-01') }
];

describe('BookkeepingVatMethodUtilities', () => {
    test('finds the first method and the one of a day', () => {
        expect(BookkeepingVatMethodUtilities.findFirst(METHODS)?.method).toBe(INVOICED);
        expect(BookkeepingVatMethodUtilities.findFirst([])).toBeUndefined();
        const find: (value: string) => VatMethod | undefined = value => {
            return BookkeepingVatMethodUtilities.findApplying(METHODS, day(value))?.method;
        };
        expect(find('2027-06-30')).toBeUndefined();
        expect(find('2027-07-01')).toBe(INVOICED);
        expect(find('2027-12-31')).toBe(INVOICED);
        expect(find('2028-01-01')).toBe(RECEIVED);
        expect(find('2030-05-05')).toBe(NO_VAT);
    });

    test('knows the days without VAT', () => {
        const isFree: (value: string) => boolean = value => BookkeepingVatMethodUtilities.isVatFree(METHODS, day(value));
        expect(isFree('2027-06-30')).toBe(true);
        expect(isFree('2027-07-01')).toBe(false);
        expect(isFree('2028-12-31')).toBe(false);
        expect(isFree('2029-01-01')).toBe(true);
        // nobody said what was before
        const unknown: BookkeepingVatMethodModel[] = [{ method: INVOICED, validFrom: day('2027-07-01') }];
        expect(BookkeepingVatMethodUtilities.isVatFree(unknown, day('2027-06-30'))).toBe(false);
        expect(BookkeepingVatMethodUtilities.isVatFree([], day('2027-06-30'))).toBe(false);
    });

    test('knows whether the company started to charge VAT', () => {
        const from: string = '2027-07-01';
        const hasStarted: (methods: BookkeepingVatMethodModel[]) => boolean = methods => BookkeepingVatMethodUtilities.hasStartedCharging(methods);
        expect(hasStarted(METHODS)).toBe(true);
        expect(hasStarted([{ method: INVOICED, validFrom: day(from), before: NO_VAT }])).toBe(true);
        expect(hasStarted([{ method: RECEIVED, validFrom: day('2029-01-01') }, { method: NO_VAT, validFrom: day(from) }])).toBe(true);
        // it only stopped, always did, or never did
        expect(hasStarted([{ method: INVOICED, validFrom: day('2027-01-01') }, { method: NO_VAT, validFrom: day(from) }])).toBe(false);
        expect(hasStarted([{ method: INVOICED, validFrom: day(from), before: RECEIVED }])).toBe(false);
        expect(hasStarted([{ method: NO_VAT, validFrom: day(from), before: NO_VAT }])).toBe(false);
        expect(hasStarted([])).toBe(false);
    });

    test('works out the VAT of a sale by the method of the day its work was done', () => {
        const resolve: (value: string, methods?: BookkeepingVatMethodModel[]) => VatMethod = (value, methods = METHODS) => {
            return BookkeepingVatMethodUtilities.resolveMethodOfWork(methods, day(value));
        };
        expect(resolve('2027-07-01')).toBe(INVOICED);
        expect(resolve('2028-06-01')).toBe(RECEIVED);
        // paid in advance before the VAT started, and work after it ended
        expect(resolve('2027-06-30')).toBe(INVOICED);
        expect(resolve('2029-06-01')).toBe(RECEIVED);
        // before the books, by what was said about it
        expect(resolve('2026-01-01', [{ method: INVOICED, validFrom: day('2027-01-01'), before: RECEIVED }])).toBe(RECEIVED);
        expect(resolve('2026-01-01', [{ method: RECEIVED, validFrom: day('2027-01-01') }])).toBe(RECEIVED);
        // a payment made the company charge VAT, so the work before is taxed once it is paid
        expect(resolve('2027-06-30', [{ method: INVOICED, validFrom: day('2027-07-01'), before: NO_VAT, untaxedPaymentIds: ['payment'] }]))
            .toBe(RECEIVED);
        expect(resolve('2027-06-30', [])).toBe(INVOICED);
    });

    test('lets VAT wait for customers only since it can', () => {
        const isPossible: (methods: BookkeepingVatMethodModel[], value: string) => boolean = (methods, value) => {
            return BookkeepingVatMethodUtilities.isWaitingPossible(methods, day(value));
        };
        expect(isPossible(METHODS, '2027-12-31')).toBe(false);
        expect(isPossible(METHODS, '2028-01-01')).toBe(true);
        // what was sold by payments may still be open after the change
        expect(isPossible(METHODS, '2029-06-01')).toBe(true);
        expect(isPossible([{ method: INVOICED, validFrom: day('2027-01-01'), before: RECEIVED }], '2027-02-01')).toBe(true);
        expect(isPossible([{ method: INVOICED, validFrom: day('2027-07-01'), before: NO_VAT, untaxedPaymentIds: [] }], '2027-08-01')).toBe(true);
        expect(isPossible([{ method: INVOICED, validFrom: day('2027-01-01') }], '2027-02-01')).toBe(false);
    });
});
