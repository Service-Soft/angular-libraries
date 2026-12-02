import { ServiceAccountApiKeyModel } from 'zibri-contract';

/**
 * An API key as it shows in the list.
 */
export type ServiceAccountApiKeyRow = {
    /**
     * The key.
     */
    apiKey: ServiceAccountApiKeyModel,
    /**
     * The id of its name, which describes its button.
     */
    nameId: string,
    /**
     * Its permissions, in words.
     */
    permissions: string,
    /**
     * Where it acts, in words.
     */
    actsIn: string,
    /**
     * When it expires, in words.
     */
    expiresAt: string,
    /**
     * When it was last used, in words.
     */
    lastUsedAt: string,
    /**
     * When it was created, in words.
     */
    createdAt: string
};