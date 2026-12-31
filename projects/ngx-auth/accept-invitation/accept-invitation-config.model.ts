/**
 * The texts of the page the link of an invitation opens.
 */
export type AcceptInvitationLabels = {
    /**
     * The heading of the page.
     */
    title: string,
    /**
     * Says who is invited, from the invited email.
     */
    invitedAs: (email: string) => string,
    /**
     * Shown when the link doesn't work, like when it was used, revoked or ran out.
     */
    invalid: string,
    /**
     * Shown when the link ran out and the api mailed a new one to the invited email.
     */
    renewed: string,
    /**
     * The label of the input of the password of the account the invitation creates.
     */
    password: string,
    /**
     * Shown for an invitation that creates its account without a password: accepting logs the user in, and later they
     * log in with a link sent by email.
     */
    withoutPassword: string,
    /**
     * The button that accepts the invitation.
     */
    accept: string,
    /**
     * The button that declines the invitation.
     */
    decline: string,
    /**
     * The question before the invitation is declined.
     */
    declineTitle: string,
    /**
     * Says what declining does.
     */
    declineMessage: string,
    /**
     * The button that keeps the invitation when asked whether to decline it.
     */
    cancel: string,
    /**
     * Shown when accepting needs a login as the invited account, while nobody is logged in.
     */
    loginRequired: string,
    /**
     * Shown while somebody else than the invited email is logged in.
     */
    otherAccount: string,
    /**
     * The link to the login.
     */
    login: string,
    /**
     * The button that logs out of another account.
     */
    logout: string,
    /**
     * Shown once the invitation was accepted by a logged in account.
     */
    accepted: string,
    /**
     * Shown once the invitation was accepted with the password of the account it created.
     */
    acceptedWithPassword: string,
    /**
     * The link on into the app once the invitation was accepted by a logged in account.
     */
    continue: string,
    /**
     * Shown once the invitation was declined.
     */
    declined: string,
    /**
     * Shown when a request failed without a message of the api, like without a connection.
     */
    failed: string
};

/**
 * How the page the link of an invitation opens looks and works.
 */
export type AcceptInvitationConfig = {
    /**
     * The texts of the page.
     */
    labels: AcceptInvitationLabels,
    /**
     * The least number of characters of the password of the account an invitation creates, the minLength of the
     * password policy of the api. Without it, the api says what is too short.
     */
    newPasswordMinLength: number | undefined
};