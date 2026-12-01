import { describe, expect, test } from 'vitest';
import { FiscalYearModel } from 'zibri-contract';

import { FISCAL_YEAR_2025, FISCAL_YEAR_2026, FISCAL_YEARS } from '../fixtures/bookkeeping.fixtures';
import { BookkeepingFiscalYearUtilities } from './bookkeeping-fiscal-year.utilities';

const DAY_FORMAT: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' };

describe('BookkeepingFiscalYearUtilities', () => {
    test('names a calendar year by its year, and any other by its days', () => {
        const short: FiscalYearModel = { ...FISCAL_YEAR_2025, start: new Date('2025-03-15T00:00:00.000Z') };

        expect(BookkeepingFiscalYearUtilities.resolveLabel(FISCAL_YEAR_2026, DAY_FORMAT, 'en-US')).toBe('2026');
        expect(BookkeepingFiscalYearUtilities.resolveLabel(short, DAY_FORMAT, 'en-US')).toBe('03/15/2025 – 12/31/2025');
        expect(BookkeepingFiscalYearUtilities.resolveLabel(short, DAY_FORMAT, 'de')).toBe('15.03.2025 – 31.12.2025');
    });

    test('offers the latest fiscal year first, and shows the one of a day, or the latest when none holds it', () => {
        expect(BookkeepingFiscalYearUtilities.resolveOptions(FISCAL_YEARS, DAY_FORMAT, 'en-US').map(option => option.label))
            .toEqual(['2026', '2025']);
        expect(BookkeepingFiscalYearUtilities.findFiscalYearOf(FISCAL_YEARS, new Date('2025-06-30T00:00:00.000Z'))).toBe(FISCAL_YEAR_2025);
        expect(BookkeepingFiscalYearUtilities.findFiscalYearOf(FISCAL_YEARS, new Date('2030-01-01T00:00:00.000Z'))).toBe(FISCAL_YEAR_2026);
        expect(BookkeepingFiscalYearUtilities.findFiscalYearOf([], new Date())).toBeUndefined();
    });
});
