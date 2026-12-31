/**
 * The texts of where the logged in user is logged in.
 */
export type SessionsLabels = {
    /**
     * The heading.
     */
    title: string,
    /**
     * Shown for the login of this browser.
     */
    thisDevice: string,
    /**
     * Shown for a login whose browser the api doesn't know.
     */
    unknownBrowser: string,
    /**
     * When a login was last used, from the date as the app shows dates.
     */
    lastUsedOn: (date: string) => string,
    /**
     * The button that ends one login.
     */
    logout: string,
    /**
     * The question before one login is ended, with what the table calls its browser.
     */
    logoutTitle: (browser: string) => string,
    /**
     * Says what ending the login of another device does.
     */
    logoutMessage: string,
    /**
     * Says what ending the login of this browser does.
     */
    logoutCurrentMessage: string,
    /**
     * The button that ends every login.
     */
    logoutEverywhere: string,
    /**
     * The question before every login is ended.
     */
    logoutEverywhereTitle: string,
    /**
     * Says what ending every login does.
     */
    logoutEverywhereMessage: string,
    /**
     * The button that keeps the logins when asked whether to end them.
     */
    cancel: string,
    /**
     * Announced once a login was ended.
     */
    loggedOut: string
};

/**
 * What the list of where the logged in user is logged in shows.
 */
export type SessionsConfig = {
    /**
     * The texts.
     */
    labels: SessionsLabels
};