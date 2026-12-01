import { ServiceAccountApiKeyModel, ServiceAccountModel } from 'zibri-contract';

/**
 * A key the user wants to revoke.
 */
export type ServiceAccountApiKeyRevocation = {
    /**
     * The service account it belongs to.
     */
    serviceAccount: ServiceAccountModel,
    /**
     * The key.
     */
    apiKey: ServiceAccountApiKeyModel
};