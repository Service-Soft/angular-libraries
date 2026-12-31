/**
 * What an entry books on accounts of something bought, or of something sold.
 */
export type JournalEntryVatTrade = {
    /**
     * The ids of the accounts.
     */
    accountIds: string[],
    /**
     * The amount before tax in minor units, below zero for what is taken back of something sold.
     */
    amount: number
};
