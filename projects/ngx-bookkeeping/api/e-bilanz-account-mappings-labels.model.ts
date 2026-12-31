/**
 * The texts of the account mappings of the E-Bilanz.
 */
export type EBilanzAccountMappingsLabels = {
    /**
     * The tab and the heading of the account mappings.
     */
    accountMappings: string,
    /**
     * The text of the account mappings.
     */
    accountMappingsText: string,
    /**
     * The heading of the accounts the findings say need a position.
     */
    unmappedAccounts: string,
    /**
     * The label of the table of the accounts mapped to a position of their own.
     */
    mappedAccounts: string,
    /**
     * What the view says while no account is mapped.
     */
    noMappings: string,
    /**
     * The button that maps an account, and the heading of its dialog.
     */
    mapAccountTitle: string,
    /**
     * The column and the field of the position of a mapping.
     */
    position: string,
    /**
     * The hint below the field of the position of a mapping.
     */
    positionHint: string,
    /**
     * The column and the field of the position of a credit balance.
     */
    creditPosition: string,
    /**
     * The hint below that field.
     */
    creditPositionHint: string,
    /**
     * The button that maps an account the findings name.
     */
    map: string,
    /**
     * The name of that button, with the account.
     */
    mapOf: (account: string) => string,
    /**
     * The heading of the dialog that edits a mapping, with the account.
     */
    editOf: (account: string) => string,
    /**
     * The question before a mapping is deleted, with the account.
     */
    deleteTitle: (account: string) => string
};