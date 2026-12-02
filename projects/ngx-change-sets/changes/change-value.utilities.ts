import { formatDate } from '@angular/common';

// only full ISO dates, like the api sends them. Anything new Date() accepts would include strings like '1' or 'May'.
const ISO_DATE: RegExp = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;

// the day and the time as the other libraries show a moment, in the order and with the separators of the locale
const LOCALE_DATE_TIME: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
};

/**
 * Formats the values of changes and the dates of change sets for reading.
 */
export abstract class ChangeValueUtilities {
    /**
     * Formats a changed value as text: dates like formatDate does, lists of simple values on one line, objects as
     * indented json, and a dash for no value.
     * @param value - The previous or new value of a change.
     * @param dateFormat - The format of dates, in the format of Angular's DatePipe, or undefined for the day and the
     * time in the language of the locale.
     * @param locale - The locale dates are formatted in.
     * @returns The text to show.
     */
    static format(value: unknown, dateFormat: string | undefined, locale: string): string {
        if (value == undefined) {
            return '-';
        }
        if (value instanceof Date || (typeof value === 'string' && ISO_DATE.test(value))) {
            return this.formatDate(value, dateFormat, locale);
        }
        if (Array.isArray(value) && value.every(item => !this.isObject(item))) {
            return `[${value.map(item => JSON.stringify(item)).join(', ')}]`;
        }
        // values come from the api as json, so everything that isn't a string is a number, a boolean or an object.
        return typeof value === 'string' ? value : JSON.stringify(value, undefined, 2);
    }

    /**
     * Formats a moment, like when a change set was created, in the time zone of the browser.
     * @param date - The moment, or an ISO date.
     * @param dateFormat - A fixed format, in the format of Angular's DatePipe, like 'dd.MM.yyyy HH:mm', or undefined for
     * the day and the time in the language of the locale, like '10/12/2026, 02:30 PM' in 'en-US' and '12.10.2026, 14:30'
     * in 'de'.
     * @param locale - The locale it is formatted in, the LOCALE_ID of the app.
     * @returns The text to show.
     */
    static formatDate(date: Date | string, dateFormat: string | undefined, locale: string): string {
        return dateFormat == undefined
            ? new Intl.DateTimeFormat(locale, LOCALE_DATE_TIME).format(new Date(date))
            : formatDate(date, dateFormat, locale);
    }

    private static isObject(value: unknown): boolean {
        return typeof value === 'object' && value != undefined;
    }
}