/**
 * A key that was just created, shown until the user is done with it.
 */
export type ServiceAccountSecret = {
    /**
     * The service account it belongs to.
     */
    serviceAccountId: string,
    /**
     * The name of the key.
     */
    name: string,
    /**
     * The key itself.
     */
    key: string
};