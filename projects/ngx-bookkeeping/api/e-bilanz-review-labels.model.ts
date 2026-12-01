/**
 * The texts of the step that shows the E-Bilanz: what it needs, and its content.
 */
export type EBilanzReviewLabels = {
    /**
     * The heading of what the E-Bilanz needs before it can be prepared.
     */
    findings: string,
    /**
     * The text above those findings.
     */
    findingsText: string,
    /**
     * What a finding about the whole E-Bilanz names in place of a position.
     */
    wholeFinding: string,
    /**
     * The label of the version of the taxonomy the E-Bilanz is stated in.
     */
    taxonomyVersion: string,
    /**
     * The label of which balance sheet it states.
     */
    accountingStandard: string,
    /**
     * The label of the company the E-Bilanz states.
     */
    company: string,
    /**
     * The label of the tax number of the company.
     */
    taxNumber: string,
    /**
     * The note above the content of a preview.
     */
    previewNote: string,
    /**
     * The note above the content of the latest preparation, with when it was prepared.
     */
    preparationNote: (moment: string) => string,
    /**
     * What the view says while there is neither a preparation nor a preview to show.
     */
    noContent: string,
    /**
     * What each statement of the positions is called, by its name in the api, like `balanceSheet`. A statement the
     * labels don't name shows by its name. Those of `balanceSheet` and `incomeStatement` are the tabs of the content.
     */
    statements: Record<string, string>,
    /**
     * The header of the positions and their accounts.
     */
    position: string,
    /**
     * The header of their amounts.
     */
    amount: string,
    /**
     * What a position the books don't state shows in place of its amount.
     */
    nil: string,
    /**
     * What NIL means, above the positions.
     */
    nilText: string,
    /**
     * The tab and the table of the statement of changes in fixed assets.
     */
    fixedAssets: string,
    /**
     * What the view says when the E-Bilanz has no row of the fixed assets.
     */
    noFixedAssets: string
};
