import { EBilanzConfig } from './e-bilanz-config.model';
import { EBilanzLabelsChanges } from './e-bilanz-labels-changes.model';

/**
 * The values to change in the config of the E-Bilanz. Everything is optional, including every single path and label,
 * but the requests need the baseUrl once.
 */
export type EBilanzConfigChanges = Partial<Omit<EBilanzConfig, 'baseUrl' | 'paths' | 'labels'>> & {
    /**
     * The url of the E-Bilanz routes of your api, like 'https://api.example.com/e-bilanz'.
     */
    baseUrl?: string,
    /**
     * The paths to change.
     */
    paths?: Partial<EBilanzConfig['paths']>,
    /**
     * The labels to change, by the part of the view that shows them.
     */
    labels?: EBilanzLabelsChanges
};
