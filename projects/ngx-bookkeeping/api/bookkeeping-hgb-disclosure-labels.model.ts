/**
 * The texts of the dialog of the disclosure of the annual accounts to the company register, the obligation
 * `disclosure` of the conformance `hgb-corporation`, to translate them.
 */
export type BookkeepingHgbDisclosureLabels = {
    /**
     * The button of the obligation while it is open.
     */
    disclose: string,
    /**
     * The button of the obligation once it is done.
     */
    show: string,
    /**
     * The heading of the dialog, with what the fiscal year is called.
     */
    title: (fiscalYear: string) => string,
    /**
     * The step that downloads the balance sheet to deposit.
     */
    downloadStep: string,
    /**
     * What the file to deposit is.
     */
    downloadHint: string,
    /**
     * The button that downloads it.
     */
    download: string,
    /**
     * When it was last downloaded.
     */
    downloadedOn: (day: string) => string,
    /**
     * The step that uploads it to the Publikations-Plattform.
     */
    uploadStep: string,
    /**
     * How a deposit is ordered on the Publikations-Plattform.
     */
    depositHint: string,
    /**
     * How the annual accounts are submitted on the Publikations-Plattform, for a company that doesn't deposit.
     */
    submitHint: string,
    /**
     * The link to the Publikations-Plattform.
     */
    platform: string,
    /**
     * The step that marks the disclosure as done.
     */
    fulfillStep: string,
    /**
     * Why it isn't marked as done yet: the deposit needs to be downloaded first.
     */
    downloadFirst: string,
    /**
     * Why the user may neither download nor mark it.
     */
    notPermitted: string
};