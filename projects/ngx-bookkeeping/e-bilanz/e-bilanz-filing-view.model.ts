import { FileReference } from 'zibri-contract';

/**
 * A record of the E-Bilanz as it shows.
 */
export type EBilanzFilingView = {
    /**
     * The id of the record.
     */
    id: string,
    /**
     * What it records.
     */
    kind: string,
    /**
     * Which filing a preparation corrects and how, or an empty string for a record that corrects none.
     */
    correction: string,
    /**
     * When it was recorded, formatted.
     */
    recordedAt: string,
    /**
     * The ticket of a transmission, or an empty string for none.
     */
    ticket: string,
    /**
     * Whether a transmission was accepted, or an empty string for a record that is no transmission.
     */
    result: string,
    /**
     * What the tax administration answered.
     */
    messages: string[],
    /**
     * The protocol, which downloads from its url, or undefined for none to download.
     */
    protocol: FileReference | undefined,
    /**
     * The text of the button that downloads the protocol.
     */
    downloadLabel: string
};
