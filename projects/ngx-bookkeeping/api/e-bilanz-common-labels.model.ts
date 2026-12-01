import { EBilanzAccountingStandard } from 'zibri-contract';

/**
 * The texts of the E-Bilanz around its parts: its heading, its status, its tabs, the steps of filing it and what they
 * say about how far it is filed.
 */
export type EBilanzCommonLabels = {
    /**
     * The heading of the E-Bilanz of a fiscal year, with what the fiscal year is called.
     */
    eBilanz: (fiscalYear: string) => string,
    /**
     * What the view says while no fiscal year is closed, which the E-Bilanz states.
     */
    noClosedFiscalYears: string,
    /**
     * What the view says when the E-Bilanz of the fiscal year couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * The status of an E-Bilanz that isn't prepared.
     */
    notPrepared: string,
    /**
     * The status of an E-Bilanz prepared as the books state it.
     */
    prepared: string,
    /**
     * The status of an E-Bilanz prepared before the books changed.
     */
    outdated: string,
    /**
     * The status of an E-Bilanz that is filed, transmitted or by hand.
     */
    filed: string,
    /**
     * The status of an E-Bilanz that is filed, while a correction of it is prepared or needs to be.
     */
    correcting: string,
    /**
     * The label of the last day the E-Bilanz can be filed on.
     */
    deadline: string,
    /**
     * What each balance sheet the E-Bilanz can state is called.
     */
    accountingStandards: Record<EBilanzAccountingStandard, string>,
    /**
     * The tab of filing the E-Bilanz, with its steps.
     */
    filing: string,
    /**
     * What screen readers call the list of the steps of filing it.
     */
    steps: string,
    /**
     * The step that prepares the E-Bilanz.
     */
    prepareStep: string,
    /**
     * The step that shows what was prepared.
     */
    reviewStep: string,
    /**
     * The step that sends the E-Bilanz as a test.
     */
    testStep: string,
    /**
     * The step that sends the E-Bilanz for real, or downloads it and marks it as filed by hand.
     */
    fileStep: string,
    /**
     * The button of the last step, which shows the records.
     */
    showRecords: string,
    /**
     * Why the steps after preparing it wait while it isn't prepared.
     */
    notPreparedReason: string,
    /**
     * Why the steps after preparing it wait, and filing is disabled, while the books changed since it was prepared.
     */
    outdatedReason: string,
    /**
     * What the filing says once the books, or what the E-Bilanz states beside them, changed since it was filed: that a
     * correction is prepared.
     */
    correctionReason: string,
    /**
     * How a filed E-Bilanz is corrected, below how it was filed.
     */
    correctionHint: string,
    /**
     * How a filed E-Bilanz was filed: sent and accepted, with when and the ticket of the transmission.
     */
    transmittedSummary: (moment: string, ticket: string) => string,
    /**
     * How a filed E-Bilanz was filed: marked as filed by hand, with when.
     */
    manuallyFiledSummary: (moment: string) => string,
    /**
     * What a step of filing says to a user who may neither send nor download it.
     */
    noPermission: string
};
