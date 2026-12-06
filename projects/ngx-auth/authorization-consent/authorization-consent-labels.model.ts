/**
 * The texts of the page where a person grants a client access.
 */
export type AuthorizationConsentLabels = {
    /**
     * The heading of the page, with the name of the client.
     */
    title: (clientName: string) => string,
    /**
     * The heading of the page while it doesn't know the client.
     */
    titleWithoutClient: string,
    /**
     * What granting means, with the name of the client and the host its answer goes to.
     */
    description: (clientName: string, redirectHost: string) => string,
    /**
     * Shown while the request loads.
     */
    loading: string,
    /**
     * Shown when the request couldn't be loaded, like when it expired or was decided already.
     */
    loadingFailed: string,
    /**
     * Shown when the authorization server refused the client before a person could decide, like a client it doesn't
     * know.
     */
    refused: string,
    /**
     * Shown when the user acts in no tenant, which the client acts in.
     */
    noTenant: string,
    /**
     * Shown when no service account is a member of the tenant the user acts in.
     */
    noServiceAccounts: string,
    /**
     * The label of the service account to choose.
     */
    serviceAccount: string,
    /**
     * The hint of the service account to choose.
     */
    serviceAccountHint: string,
    /**
     * The label of the permissions to choose.
     */
    permissions: string,
    /**
     * The hint of the permissions to choose.
     */
    permissionsHint: string,
    /**
     * The button granting the access.
     */
    allow: string,
    /**
     * The button refusing it.
     */
    deny: string,
    /**
     * Shown while the browser goes back to the client, with its name.
     */
    redirecting: (clientName: string) => string,
    /**
     * Shown instead of going back to the client when the address to go back to isn't on the host the page named, with
     * that host.
     */
    redirectRefused: (redirectHost: string) => string,
    /**
     * Shown when the decision couldn't be sent without a message of the api, like without a connection.
     */
    failed: string
};