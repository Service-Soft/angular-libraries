/**
 * The days of the books. The api holds a day as its midnight UTC, like the start of a fiscal year or the posting day of
 * an entry, while the date inputs of ui hold the midnight of the day in the time zone of the browser. These convert
 * between both, so a day stays the same day wherever the browser is.
 */
export abstract class BookkeepingDayUtilities {
    /**
     * Resolves the day of the books of a date of an input.
     * @param date - The date, at any time of its day in the time zone of the browser.
     * @returns The same day at midnight UTC, as the api takes it.
     */
    static resolveDay(date: Date): Date {
        return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    }

    /**
     * Resolves the date of an input of a day of the books.
     * @param day - The day, at midnight UTC.
     * @returns The same day at midnight in the time zone of the browser, as the date inputs of ui hold it.
     */
    static resolveLocalDate(day: Date): Date {
        return new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
    }

    /**
     * Resolves the day after a day of the books.
     * @param day - The day, at midnight UTC.
     * @returns The next day, at midnight UTC.
     */
    static resolveNextDay(day: Date): Date {
        return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + 1));
    }

    /**
     * Resolves the last day of a year from a day: the day before the same day a year later, like the end of a fiscal
     * year after another that names none.
     * @param start - The first day, at midnight UTC.
     * @returns The last day, at midnight UTC, like 2027-12-31 for 2027-01-01.
     */
    static resolveYearEnd(start: Date): Date {
        return new Date(Date.UTC(start.getUTCFullYear() + 1, start.getUTCMonth(), start.getUTCDate() - 1));
    }

    /**
     * Resolves the last day of a period of months from its first day, like the latest end of a fiscal year that lasts
     * 12 months at most. A period from the 31st ends on the last day of a shorter month, as the api counts it.
     * @param start - The first day, at midnight UTC.
     * @param months - How many months the period lasts.
     * @returns The last day, at midnight UTC, like 2028-06-30 for 2027-01-01 and 18 months.
     */
    static resolvePeriodEnd(start: Date, months: number): Date {
        const after: Date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, start.getUTCDate()));
        // Date.UTC runs the day over into the next month where the month after has fewer days
        return after.getUTCDate() === start.getUTCDate()
            ? new Date(Date.UTC(after.getUTCFullYear(), after.getUTCMonth(), after.getUTCDate() - 1))
            : new Date(Date.UTC(after.getUTCFullYear(), after.getUTCMonth(), 0));
    }

    /**
     * Resolves today as a day of the books.
     * @returns Today in the time zone of the browser, at midnight UTC.
     */
    static resolveToday(): Date {
        return this.resolveDay(new Date());
    }

    /**
     * Whether two days are of the same month.
     * @param a - The one day at midnight UTC.
     * @param b - The other day at midnight UTC.
     * @returns True for days of one month of the same year.
     */
    static isSameMonth(a: Date, b: Date): boolean {
        return a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth();
    }

    /**
     * Gets a day as the api takes it in a query or a path, like `2026-03-31`.
     * @param day - The day, at midnight UTC.
     * @returns The day in ISO format.
     */
    static getQueryValue(day: Date): string {
        return day.toISOString().slice(0, 10);
    }

    /**
     * Formats a day of the books in a language, the same day in every time zone.
     * @param day - The day, at midnight UTC.
     * @param format - The options of Intl.DateTimeFormat, like `{ year: 'numeric', month: '2-digit', day: '2-digit' }`.
     * @param locale - The locale, like the LOCALE_ID of the app.
     * @returns The formatted day, like '03/31/2026' in 'en-US' or '31.03.2026' in 'de'.
     */
    static format(day: Date, format: Intl.DateTimeFormatOptions, locale: string): string {
        return new Intl.DateTimeFormat(locale, { ...format, timeZone: 'UTC' }).format(day);
    }

    /**
     * Formats a moment, like when a record was made, in a language: its day in the format of the days and its time, in
     * the time zone of the browser.
     * @param moment - The moment.
     * @param format - The options of Intl.DateTimeFormat of the days, like `{ year: 'numeric', month: '2-digit', day: '2-digit' }`.
     * @param locale - The locale, like the LOCALE_ID of the app.
     * @returns The formatted moment, like '03/31/2026, 02:30 PM' in 'en-US' or '31.03.2026, 14:30' in 'de'.
     */
    // a moment is no day of the books, so it shows where the user is, not in UTC.
    static formatMoment(moment: Date, format: Intl.DateTimeFormatOptions, locale: string): string {
        return new Intl.DateTimeFormat(locale, { ...format, hour: '2-digit', minute: '2-digit' }).format(moment);
    }
}