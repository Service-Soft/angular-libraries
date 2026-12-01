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
     * What the view says when the account mappings couldn't be loaded.
     */
    loadingFailed: string,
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
     * The heading of the form that maps an account.
     */
    mapAccountTitle: string,
    /**
     * The header and the input of the position of a mapping.
     */
    position: string,
    /**
     * The hint below the position of a mapping.
     */
    positionHint: string,
    /**
     * The input of the position of a credit balance.
     */
    creditPosition: string,
    /**
     * The hint below that input.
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
     * The button that edits a mapping.
     */
    edit: string,
    /**
     * The name of that button, with the account.
     */
    editOf: (account: string) => string,
    /**
     * The button that removes a mapping.
     */
    remove: string,
    /**
     * The name of that button, with the account.
     */
    removeOf: (account: string) => string,
    /**
     * The button that saves a mapping.
     */
    save: string,
    /**
     * What the view says once an account was mapped, with the account.
     */
    mapped: (account: string) => string,
    /**
     * What the view says once a mapping was removed, with the account.
     */
    removed: (account: string) => string
};
