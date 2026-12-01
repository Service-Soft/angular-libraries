import { InputOption } from '@service-soft/ui/input';
import { FiscalYearModel } from 'zibri-contract';

import { BookkeepingDayUtilities } from './bookkeeping-day.utilities';

/**
 * The fiscal years as the views offer them to choose from.
 */
export abstract class BookkeepingFiscalYearUtilities {
    /**
     * Resolves what a fiscal year is called: its calendar year, like '2026', or its first and last day, like
     * '07/01/2025 – 06/30/2026' in 'en-US', for one that is no calendar year.
     * @param fiscalYear - The fiscal year.
     * @param dateFormat - The format of its days, the options of Intl.DateTimeFormat.
     * @param locale - The locale, like the LOCALE_ID of the app.
     * @returns The name.
     */
    static resolveLabel(fiscalYear: FiscalYearModel, dateFormat: Intl.DateTimeFormatOptions, locale: string): string {
        const { start, end } = fiscalYear;
        const isCalendarYear: boolean = start.getUTCFullYear() === end.getUTCFullYear()
            && start.getUTCMonth() === 0 && start.getUTCDate() === 1
            && end.getUTCMonth() === 11 && end.getUTCDate() === 31;
        if (isCalendarYear) {
            return String(start.getUTCFullYear());
        }
        return `${BookkeepingDayUtilities.format(start, dateFormat, locale)} – ${BookkeepingDayUtilities.format(end, dateFormat, locale)}`;
    }

    /**
     * Resolves the fiscal years as the options of a select, the latest first.
     * @param fiscalYears - The fiscal years, as the api answers them.
     * @param dateFormat - The format of their days, the options of Intl.DateTimeFormat.
     * @param locale - The locale, like the LOCALE_ID of the app.
     * @returns An option per fiscal year, whose value is its id.
     */
    static resolveOptions(fiscalYears: FiscalYearModel[], dateFormat: Intl.DateTimeFormatOptions, locale: string): InputOption<string>[] {
        return this.getLatestFirst(fiscalYears)
            .map(fiscalYear => ({ label: this.resolveLabel(fiscalYear, dateFormat, locale), value: fiscalYear.id }));
    }

    /**
     * Finds the fiscal year a view shows first: the one of a day, or the latest when none holds it.
     * @param fiscalYears - The fiscal years.
     * @param day - The day, at midnight UTC, like today.
     * @returns The fiscal year, or undefined when there is none.
     */
    static findFiscalYearOf(fiscalYears: FiscalYearModel[], day: Date): FiscalYearModel | undefined {
        const holding: FiscalYearModel | undefined = fiscalYears.find(fiscalYear => {
            return fiscalYear.start.getTime() <= day.getTime() && day.getTime() <= fiscalYear.end.getTime();
        });
        return holding ?? this.getLatestFirst(fiscalYears)[0];
    }

    private static getLatestFirst(fiscalYears: FiscalYearModel[]): FiscalYearModel[] {
        return [...fiscalYears].sort((a, b) => b.start.getTime() - a.start.getTime());
    }
}
