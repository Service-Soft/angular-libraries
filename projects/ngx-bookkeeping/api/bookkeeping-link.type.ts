/**
 * A link to a route of the app, as routerLink takes it: a url like '/annual-statements', or its commands like
 * `['/annual-statements', id]`. The routes are the app's, so the views of the books only link to what it gives them.
 */
export type BookkeepingLink = string | unknown[];