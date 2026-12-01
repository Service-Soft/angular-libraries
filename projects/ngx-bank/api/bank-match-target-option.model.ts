/**
 * Something a transaction can be matched with, as the user chooses it, like an invoice.
 */
export type BankMatchTargetOption = {
    /**
     * Its id, which the match names as its target.
     */
    id: string,
    /**
     * What it is called, its number and the name of whom it is of, like '2026-0002 Example Ltd.'.
     */
    label: string
};
