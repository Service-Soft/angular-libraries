import { ExpenseDataModel } from 'zibri-contract';

import { BookkeepingDayUtilities } from './bookkeeping-day.utilities';
import { BookkeepingPerformancePeriod } from './bookkeeping-performance-period.model';

/**
 * When what an expense or an entry books was done. A form leaves the last day empty for something done on one day, while
 * the api takes both days.
 */
export abstract class BookkeepingPerformanceUtilities {
    /**
     * Whether the last day of a form doesn't fit: before the first one, or without one.
     * @param period - The days of the form.
     * @returns True for one that doesn't.
     */
    static isEndInvalid({ performanceStart, performanceEnd }: BookkeepingPerformancePeriod): boolean {
        return performanceEnd != undefined && (performanceStart == undefined || performanceEnd < performanceStart);
    }

    /**
     * Resolves the days the api takes of those of a form.
     * @param period - The days of the form.
     * @returns The first and the last day, both null for none.
     */
    static resolveDays({ performanceStart, performanceEnd }: BookkeepingPerformancePeriod): Pick<ExpenseDataModel, 'performanceStart' | 'performanceEnd'> {
        if (performanceStart == undefined) {
            // eslint-disable-next-line unicorn/no-null -- the api takes null for a document that doesn't say when it was done
            return { performanceStart: null, performanceEnd: null };
        }
        return {
            performanceStart: BookkeepingDayUtilities.resolveDay(performanceStart),
            performanceEnd: BookkeepingDayUtilities.resolveDay(performanceEnd ?? performanceStart)
        };
    }

    /**
     * Resolves the day by which the VAT of what a form is about is judged: the last one it was done on, or the one of the
     * document while none is said.
     * @param period - The days of the form.
     * @param documentDate - The day of the document.
     * @returns The day of the books, undefined without any.
     */
    static resolvePerformedOn({ performanceStart, performanceEnd }: BookkeepingPerformancePeriod, documentDate: Date | undefined): Date | undefined {
        const day: Date | undefined = performanceEnd ?? performanceStart ?? documentDate;
        return day == undefined ? undefined : BookkeepingDayUtilities.resolveDay(day);
    }

    /**
     * Resolves the days a form shows of those the api answers.
     * @param days - The first and the last day of the api.
     * @returns The days, without the last one for something done on one day.
     */
    static resolveLocalPeriod({ performanceStart, performanceEnd }: Pick<ExpenseDataModel, 'performanceStart' | 'performanceEnd'>): BookkeepingPerformancePeriod {
        if (performanceStart == undefined) {
            return {};
        }
        return {
            performanceStart: BookkeepingDayUtilities.resolveLocalDate(performanceStart),
            ...performanceEnd == undefined || performanceEnd.getTime() === performanceStart.getTime()
                ? {}
                : { performanceEnd: BookkeepingDayUtilities.resolveLocalDate(performanceEnd) }
        };
    }
}
