/**
 * The texts of the page a link to log in with opens. The texts of the steps a login can wait for, like a second factor,
 * come from provideLoginConfig and provideSecondFactorConfig.
 */
export type LoginLinkLabels = {
    /**
     * The heading of the page.
     */
    title: string,
    /**
     * Says what the button does, above it.
     */
    message: string,
    /**
     * The button that logs in with the link.
     */
    login: string,
    /**
     * The label of the email input, which a new link is mailed to once the link doesn't work.
     */
    email: string,
    /**
     * The button that mails a new link.
     */
    requestLoginLink: string,
    /**
     * Shown once a new link was asked for. The api answers the same for an email without an account, so it says that a
     * link is on its way if there is one.
     */
    loginLinkSent: string,
    /**
     * Shown when the address of the page holds no link.
     */
    invalid: string,
    /**
     * Shown when a request failed without a message of the api, like without a connection.
     */
    failed: string
};

/**
 * How the page a link to log in with opens looks and works.
 */
export type LoginLinkConfig = {
    /**
     * The texts of the page.
     */
    labels: LoginLinkLabels
};