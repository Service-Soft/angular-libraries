import { ChangesConfig, ChangesLabels } from './changes-config.model';

/**
 * The values to change in the config of the changes. Everything is optional, including every single label.
 */
export type ChangesConfigChanges = Partial<Omit<ChangesConfig, 'labels'>> & {
    /**
     * The labels to change.
     */
    labels?: Partial<ChangesLabels>
};