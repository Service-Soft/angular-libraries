/**
 * The days of the bank. The api holds the day a transaction was booked on as its midnight UTC, while the date inputs of
 * ui hold the midnight of the day in the time zone of the browser. These convert between both, so a day stays the same
 * day wherever the browser is.
 */
export abstract class BankDayUtilities {
    /**
     * Resolves the day of the bank of a date of an input.
     * @param date - The date, at any time of its day in the time zone of the browser.
     * @returns The same day at midnight UTC, as the api takes it.
     */
    static resolveDay(date: Date): Date {
        return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    }

    /**
     * Gets a day as the api takes it in a query, like `2026-11-30`.
     * @param day - The day, at midnight UTC.
     * @returns The day in ISO format.
     */
    static getQueryValue(day: Date): string {
        return day.toISOString().slice(0, 10);
    }

    /**
     * Formats a day of the bank in a language, the same day in every time zone.
     * @param day - The day, at midnight UTC.
     * @param format - The options of Intl.DateTimeFormat, like `{ year: 'numeric', month: '2-digit', day: '2-digit' }`.
     * @param locale - The locale, like the LOCALE_ID of the app.
     * @returns The formatted day, like '11/30/2026' in 'en-US' or '30.11.2026' in 'de'.
     */
    static format(day: Date, format: Intl.DateTimeFormatOptions, locale: string): string {
        return new Intl.DateTimeFormat(locale, { ...format, timeZone: 'UTC' }).format(day);
    }
}
