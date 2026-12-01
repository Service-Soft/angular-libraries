import { LoginResult } from '@service-soft/ngx-auth/auth';

/**
 * What a login waits for: a second factor, or a new password.
 */
type PendingLoginResult = Exclude<LoginResult, Record<'type', 'loggedIn'>>;

/**
 * A login that waits for a step, which the LoginComponent continues with instead of asking for the email, like one
 * that a login link or an invitation without a password started.
 */
export type PendingLogin = {
    /**
     * What the login waits for.
     */
    result: PendingLoginResult,
    /**
     * The email of the account, when it is known, which a passkey enrolled as the first second factor is listed under.
     */
    email?: string,
    /**
     * Whether a code by email counts as the second factor of the login: not for one by a link, which proved the mailbox
     * already. Without, codes by email aren't offered as the first second factor.
     */
    emailCodesCount: boolean
};