import { BookkeepingObligationExporterModel } from 'zibri-contract';

/**
 * A format an obligation can be downloaded in, with the label of its button.
 */
export type ObligationExporterView = {
    /**
     * The format.
     */
    exporter: BookkeepingObligationExporterModel,
    /**
     * The label of its button.
     */
    label: string
};