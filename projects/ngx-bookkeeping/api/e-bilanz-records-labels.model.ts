import { EBilanzFilingKind, EBilanzTransmissionStatus } from 'zibri-contract';

/**
 * The texts of the records of the E-Bilanz.
 */
export type EBilanzRecordsLabels = {
    /**
     * The tab and the heading of the records.
     */
    records: string,
    /**
     * What the view says while there is no record.
     */
    noRecords: string,
    /**
     * What each kind of record is called.
     */
    kinds: Record<EBilanzFilingKind, string>,
    /**
     * The header of what a record records.
     */
    kind: string,
    /**
     * The header of when a record was made.
     */
    recordedAt: string,
    /**
     * The header of the ticket of a transmission.
     */
    ticket: string,
    /**
     * The header of where a transmission stands.
     */
    result: string,
    /**
     * Where a transmission stands, as a record of it states it: started, accepted, refused, failed, not known, or not
     * received.
     */
    statuses: Record<EBilanzTransmissionStatus, string>,
    /**
     * What a preparation that corrects a filed E-Bilanz says: what the record it corrects is, when it was made, and
     * what the correction corrects.
     */
    corrects: (record: string, moment: string, revisionStatus: string) => string,
    /**
     * The header of the messages of the tax administration.
     */
    messages: string,
    /**
     * The header of the protocol of a record.
     */
    protocol: string,
    /**
     * The button that downloads a protocol, with its name.
     */
    downloadProtocol: (name: string) => string
};
