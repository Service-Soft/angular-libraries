// a Sunday, from which the weekdays 0 to 6 of the api follow
const FIRST_SUNDAY: [number, number, number] = [2024, 0, 7];

/**
 * The days of the projects. The api takes a day as text, like `2027-07-31`, the due day of a task as well as the days
 * of a recurring task, and answers it as its midnight UTC, like `2027-07-31T00:00:00.000Z`, while the date inputs of
 * ui hold the midnight of the day in the time zone of the browser. These convert between them, so a day stays the same
 * day wherever the browser is.
 */
export abstract class ProjectDayUtilities {
    /**
     * Gets the day of a date of an input as the api takes it.
     * @param date - The date, at any time of its day in the time zone of the browser.
     * @returns The day, like `2027-07-31`.
     */
    static getDay(date: Date): string {
        const month: string = String(date.getMonth() + 1).padStart(2, '0');
        const day: string = String(date.getDate()).padStart(2, '0');
        return `${date.getFullYear()}-${month}-${day}`;
    }

    /**
     * Gets the day of the api a value names, as the api takes it.
     * @param value - The day as the api answers it, like `2027-07-31T00:00:00.000Z`, or as it takes it, `2027-07-31`.
     * @returns The day, like `2027-07-31`.
     */
    static getDayOf(value: string): string {
        // the date of the midnight UTC, which is the day itself in every time zone
        return value.slice(0, 10);
    }

    /**
     * Gets the day it is in the time zone of the browser, which a due day is compared with.
     * @returns The day, like `2027-07-31`.
     */
    static getToday(): string {
        return this.getDay(new Date());
    }

    /**
     * Gets the date an input shows for a day of the api.
     * @param day - The day, like `2027-07-31`, or as the api answers it, like `2027-07-31T00:00:00.000Z`.
     * @returns Its midnight in the time zone of the browser.
     */
    static getDate(day: string): Date {
        const [year = 0, month = 1, date = 1] = this.getDayOf(day).split('-')
            .map(Number);
        return new Date(year, month - 1, date);
    }

    /**
     * Formats a day of the api in a language, the same day wherever the browser is.
     * @param day - The day, like `2027-07-31`.
     * @param format - The options of Intl.DateTimeFormat.
     * @param locale - The locale, like the LOCALE_ID of the app.
     * @returns The day as it shows, like '07/31/2027' in 'en-US' or '31.07.2027' in 'de'.
     */
    static formatDay(day: string, format: Intl.DateTimeFormatOptions, locale: string): string {
        return new Intl.DateTimeFormat(locale, format).format(this.getDate(day));
    }

    /**
     * Gets the weekdays in the order a week starts with on Monday, as the api counts weeks.
     * @returns The weekdays, 1 for Monday up to 0 for Sunday.
     */
    static getWeekdays(): number[] {
        return [1, 2, 3, 4, 5, 6, 0];
    }

    /**
     * Gets the name of a weekday.
     * @param weekday - The weekday, 0 for Sunday to 6 for Saturday, as the api counts them.
     * @param locale - The locale, like the LOCALE_ID of the app.
     * @returns Its name, like 'Monday'.
     */
    static getWeekdayName(weekday: number, locale: string): string {
        const [year, month, day] = FIRST_SUNDAY;
        return new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date(year, month, day + weekday));
    }

    /**
     * Gets the name of a month.
     * @param month - The month, 1 for January to 12.
     * @param locale - The locale, like the LOCALE_ID of the app.
     * @returns Its name, like 'July'.
     */
    static getMonthName(month: number, locale: string): string {
        return new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(FIRST_SUNDAY[0], month - 1, 1));
    }

    /**
     * Writes weekdays as a list, from Monday, like 'Monday, Wednesday, and Friday'.
     * @param weekdays - The weekdays, 0 for Sunday to 6 for Saturday.
     * @param locale - The locale, like the LOCALE_ID of the app.
     * @returns The names as a list.
     */
    static formatWeekdays(weekdays: number[], locale: string): string {
        const names: string[] = this.getWeekdays().filter(weekday => weekdays.includes(weekday))
            .map(weekday => this.getWeekdayName(weekday, locale));
        return new Intl.ListFormat(locale).format(names);
    }
}