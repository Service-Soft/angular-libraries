/**
 * A bank account of the app, as the posting rules offer it to map to an account of the books.
 */
export type BookkeepingBankAccountOption = {
    /**
     * The id of the bank account, as the posting rules name it.
     */
    id: string,
    /**
     * What it is called, like its name and IBAN.
     */
    label: string
};