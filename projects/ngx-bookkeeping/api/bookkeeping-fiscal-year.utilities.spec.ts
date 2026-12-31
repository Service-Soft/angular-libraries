import { describe, expect, test } from 'vitest';
import { BookkeepingObligationModel, FiscalYearModel } from 'zibri-contract';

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

    test('finds the earliest fiscal year whose end has passed and that isn\'t closed', () => {
        // eslint-disable-next-line unicorn/no-null -- the api answers null for an open fiscal year
        const open2025: FiscalYearModel = { ...FISCAL_YEAR_2025, closedAt: null };

        expect(BookkeepingFiscalYearUtilities.findDue([FISCAL_YEAR_2026, open2025], new Date('2027-01-15T00:00:00.000Z'))).toBe(open2025);
        expect(BookkeepingFiscalYearUtilities.findDue(FISCAL_YEARS, new Date('2027-01-15T00:00:00.000Z'))).toBe(FISCAL_YEAR_2026);
        // a fiscal year is due the day after its last
        expect(BookkeepingFiscalYearUtilities.findDue(FISCAL_YEARS, new Date('2026-12-31T00:00:00.000Z'))).toBeUndefined();
    });

    test('calls a fiscal year open until it is closed, and done once everything the api asks of it is', () => {
        const closed: FiscalYearModel = FISCAL_YEAR_2025;
        const obligation: BookkeepingObligationModel = {
            conformance: 'hgb-corporation',
            name: 'adoption',
            description: 'Have the shareholders adopt the annual accounts of the fiscal year.',
            dueOn: '2026-11-30T00:00:00.000Z',
            // eslint-disable-next-line unicorn/no-null -- the api answers null for one not done
            fulfilledAt: null,
            grantedActions: []
        };

        expect(BookkeepingFiscalYearUtilities.resolvePhase(FISCAL_YEAR_2026, undefined)).toBe('open');
        expect(BookkeepingFiscalYearUtilities.resolvePhase(closed, undefined)).toBe('closed');
        expect(BookkeepingFiscalYearUtilities.resolvePhase(closed, [obligation])).toBe('closed');
        expect(BookkeepingFiscalYearUtilities.resolvePhase(closed, [{ ...obligation, fulfilledAt: '2026-11-20T00:00:00.000Z' }])).toBe('done');
        expect(BookkeepingFiscalYearUtilities.resolvePhase(closed, [])).toBe('done');
    });
});