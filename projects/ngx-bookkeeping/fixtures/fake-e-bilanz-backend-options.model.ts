import { BookkeepingObligationAction, EBilanzAccountingStandardProposalModel, EBilanzExporterModel, EBilanzObligationAction } from 'zibri-contract';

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
    laterYearClosed?: boolean,
    /**
     * Whether a closed fiscal year asks for the corporate income tax and the trade tax return as well, whose forms are filled in by hand
     * with the guide the backend answers. False by default.
     */
    corporateTaxReturn?: boolean,
    /**
     * Whether no version of the taxonomy covers the fiscal years, so their E-Bilanz is only marked as filed elsewhere.
     * False by default.
     */
    withoutTaxonomy?: boolean,
    /**
     * Whether a preview finds the balance sheet empty, as the api does for books without balances: its finding is then
     * the only one, while the content stays that of the stage. False by default.
     */
    balanceSheetEmpty?: boolean,
    /**
     * Whether a preview finds a tax balance sheet value of the office equipment below 0, as the api does for an
     * Überleitungsrechnung changing a column by more than the books state in it: its finding is then the only one.
     * False by default.
     */
    fixedAssetTaxValueBelowZero?: boolean,
    /**
     * Which balance sheet the api proposes, with the fiscal year it was filed for, or null to answer as an api before
     * zibri 3.5, which proposes none. The Einheitsbilanz, filed for no fiscal year, by default.
     */
    accountingStandardProposal?: EBilanzAccountingStandardProposalModel | null,
    /**
     * What the user may do on the obligations, as the api answers it by their permissions: each of the E-Bilanz on its
     * obligation, and `fulfill` on those recorded by hand. Every action by default.
     */
    grantedActions?: (EBilanzObligationAction | BookkeepingObligationAction)[],
    /**
     * Whether the account money in transit is mapped to a position of its own already, so its finding is gone. False
     * by default.
     */
    transitMapped?: boolean
};