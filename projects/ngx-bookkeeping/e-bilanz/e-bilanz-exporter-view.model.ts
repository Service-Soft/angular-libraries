import { EBilanzExporterModel } from 'zibri-contract';

/**
 * An exporter of the E-Bilanz with the text of its button.
 */
export type EBilanzExporterView = {
    /**
     * The exporter.
     */
    exporter: EBilanzExporterModel,
    /**
     * The text of the button that downloads its file.
     */
    label: string
};
