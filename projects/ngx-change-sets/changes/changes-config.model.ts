/**
 * The texts the changes show, to translate them.
 */
export type ChangesLabels = {
    /**
     * The column of the names of the changed values.
     */
    key: string,
    /**
     * The column of the values before the change.
     */
    previousValue: string,
    /**
     * The column of the values after the change.
     */
    newValue: string
};

/**
 * The values the changes use.
 */
export type ChangesConfig = {
    /**
     * How dates among the changed values are shown: a fixed format of Angular's DatePipe, like 'dd.MM.yyyy HH:mm', or
     * undefined for the day and the time in the LOCALE_ID of the app, like '10/12/2026, 02:30 PM' in 'en-US' and
     * '12.10.2026, 14:30' in 'de'. Undefined by default.
     */
    dateFormat: string | undefined,
    /**
     * The texts the changes show.
     */
    labels: ChangesLabels
};