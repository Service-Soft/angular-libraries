import { LoginLinkConfig, LoginLinkLabels } from './login-link-config.model';

/**
 * The values to change in the config of the page a link to log in with opens. Everything is optional, including every
 * single label.
 */
export type LoginLinkConfigChanges = Partial<Omit<LoginLinkConfig, 'labels'>> & {
    /**
     * The labels to change.
     */
    labels?: Partial<LoginLinkLabels>
};