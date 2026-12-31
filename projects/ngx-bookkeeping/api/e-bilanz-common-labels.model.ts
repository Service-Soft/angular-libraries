import { EBilanzAccountingStandard } from 'zibri-contract';

/**
 * The texts of the E-Bilanz around its parts: its heading, its status, the steps of filing it and what they
 * say about how far it is filed.
 */
export type EBilanzCommonLabels = {
    /**
     * The heading of the E-Bilanz of a fiscal year, with what the fiscal year is called.
     */
    eBilanz: (fiscalYear: string) => string,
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
     * What screen readers call the list of the steps of filing it.
     */
    steps: string,
    /**
     * The step of the details of the E-Bilanz, like the balance sheet it states.
     */
    detailsStep: string,
    /**
     * The step that reviews the preview of the details: what the E-Bilanz needs, and its content.
     */
    reviewStep: string,
    /**
     * The step that sends the E-Bilanz as a test and for real, or downloads it and marks it as filed by hand.
     */
    fileStep: string,
    /**
     * The button of the last step, which shows the records.
     */
    showRecords: string,
    /**
     * Why the details can't go on to the review, and filing is disabled: they are incomplete.
     */
    detailsMissing: string,
    /**
     * Why filing is disabled for a user who may not prepare the E-Bilanz, while it isn't prepared.
     */
    notPreparedReason: string,
    /**
     * That the books or the details changed since the E-Bilanz was prepared, above the steps, and why filing is disabled
     * then for a user who may not prepare it.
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
     * How a filed E-Bilanz was filed: by hand, on the day the user gave when marking it.
     */
    manuallyFiledOnSummary: (day: string) => string,
    /**
     * What a step of filing says to a user who may neither send nor download it.
     */
    noPermission: string,
    /**
     * The button of the annual statement that opens the E-Bilanz to file it, while its obligation is open.
     */
    file: string,
    /**
     * The button of the annual statement that opens the E-Bilanz once its obligation is done.
     */
    show: string
};