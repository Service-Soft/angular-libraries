/**
 * An account a finding says needs a position, as the account mappings show it.
 */
export type EBilanzUnmappedAccountView = {
    /**
     * The id of the account.
     */
    accountId: string,
    /**
     * The id of its item, which the finding links to.
     */
    id: string,
    /**
     * The number and the name of the account.
     */
    label: string,
    /**
     * Its balance at the end of the fiscal year, formatted, or an empty string while it loads.
     */
    balance: string,
    /**
     * What the finding says.
     */
    message: string,
    /**
     * The name of the button that maps it.
     */
    mapLabel: string
};
