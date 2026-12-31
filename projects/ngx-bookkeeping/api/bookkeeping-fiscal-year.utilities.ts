import { InputOption } from '@service-soft/ui/input';
import { BookkeepingObligationModel, FiscalYearModel } from 'zibri-contract';

import { AnnualStatementPhase } from './annual-statement-phase.type';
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
    static resolveLabel(
        fiscalYear: Pick<FiscalYearModel, 'start' | 'end'>,
        dateFormat: Intl.DateTimeFormatOptions,
        locale: string
    ): string {
        const { start, end } = fiscalYear;
        const isCalendarYear: boolean = start.getUTCFullYear() === end.getUTCFullYear()
            && start.getUTCMonth() === 0 && start.getUTCDate() === 1
            && end.getUTCMonth() === 11 && end.getUTCDate() === 31;
        return isCalendarYear
            ? String(start.getUTCFullYear())
            : `${BookkeepingDayUtilities.format(start, dateFormat, locale)} – ${BookkeepingDayUtilities.format(end, dateFormat, locale)}`;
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

    /**
     * Finds the fiscal year whose annual statement is due: the earliest whose end has passed and that isn't closed.
     * @param fiscalYears - The fiscal years.
     * @param day - The day, at midnight UTC, like today.
     * @returns The fiscal year, or undefined when every fiscal year that ended is closed.
     */
    static findDue(fiscalYears: FiscalYearModel[], day: Date): FiscalYearModel | undefined {
        return [...fiscalYears]
            .sort((a, b) => a.start.getTime() - b.start.getTime())
            .find(fiscalYear => fiscalYear.closedAt == undefined && fiscalYear.end.getTime() < day.getTime());
    }

    /**
     * Whether the annual statement of a fiscal year was started: once it was chosen for one, and for every closed fiscal
     * year, as one closed before the api recorded the start has none.
     * @param fiscalYear - The fiscal year.
     * @returns Whether it was started.
     */
    static isAnnualStatementStarted(fiscalYear: FiscalYearModel): boolean {
        return fiscalYear.annualStatementStartedAt != undefined || fiscalYear.closedAt != undefined;
    }

    /**
     * Whether a fiscal year has ended: its last day is over in the time zone of the browser, after which the api closes
     * it.
     * @param fiscalYear - The fiscal year.
     * @returns Whether it has ended.
     */
    // the api goes by the time zone of the application, which the browser of its users usually shares. A day apart, it
    // refuses the closing with its message, which the view shows.
    static hasEnded(fiscalYear: Pick<FiscalYearModel, 'end'>): boolean {
        return BookkeepingDayUtilities.resolveToday().getTime() > fiscalYear.end.getTime();
    }

    /**
     * Resolves how far the annual statement of a fiscal year is: open while it isn't closed, closed while the api asks
     * something of it that isn't done, like filing its E-Bilanz, and done once everything is.
     * @param fiscalYear - The fiscal year.
     * @param obligations - What the api asks of the closed fiscal year, undefined while that isn't known, which counts
     * as closed.
     * @returns How far it is.
     */
    static resolvePhase(fiscalYear: FiscalYearModel, obligations: BookkeepingObligationModel[] | undefined): AnnualStatementPhase {
        if (fiscalYear.closedAt == undefined) {
            return 'open';
        }
        return obligations == undefined || obligations.some(obligation => obligation.fulfilledAt == undefined) ? 'closed' : 'done';
    }

    private static getLatestFirst(fiscalYears: FiscalYearModel[]): FiscalYearModel[] {
        return [...fiscalYears].sort((a, b) => b.start.getTime() - a.start.getTime());
    }
}