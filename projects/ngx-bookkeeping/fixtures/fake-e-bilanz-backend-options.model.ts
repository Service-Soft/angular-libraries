import { EBilanzExporterModel } from 'zibri-contract';

/**
 * How a FakeEBilanzBackend answers.
 */
export type FakeEBilanzBackendOptions = {
    /**
     * Whether the E-Bilanz can be sent from the app: with a transmitter and a certificate, without a transmitter, or
     * with a transmitter but no certificate, until one is uploaded. 'missing' by default, as none is registered for an
     * app.
     */
    transmitter?: 'configured' | 'missing' | 'no-certificate',
    /**
     * The exporters, XBRL_EXPORTER by default.
     */
    exporters?: EBilanzExporterModel[],
    /**
     * How far the E-Bilanz 2025 is filed: not prepared, with money in transit unmapped and no figures; prepared with
     * both; that preparation sent as a test that was accepted; then sent for real, which is still being sent (and ends
     * with the transmissionOutcome after transmissionDurationInMs), whose result is not known, or which was accepted;
     * or accepted, and then prepared again as a correction of an error once the books changed. 'unprepared' by
     * default.
     */
    stage?: 'unprepared' | 'prepared' | 'tested' | 'sending' | 'unknown' | 'transmitted' | 'correcting',
    /**
     * What a transmission sent through the routes, and the one of the stage 'sending', ends with: accepted or refused
     * by the tax administration, failed while it may have been sent, failed without sending anything, or not known, as
     * the transmitter didn't answer in time. 'accepted' by default.
     */
    transmissionOutcome?: 'accepted' | 'refused' | 'failed' | 'not-sent' | 'unknown',
    /**
     * How long a transmission takes until it has its result, in milliseconds. 3000 by default.
     */
    transmissionDurationInMs?: number,
    /**
     * Whether the books changed since the preparations of the stage, which are then no longer current. False by
     * default.
     */
    booksChanged?: boolean,
    /**
     * Whether the fiscal year 2026 after it is closed as well, so 2025 is only reopened after it. False by default.
     */
    laterYearClosed?: boolean
};
