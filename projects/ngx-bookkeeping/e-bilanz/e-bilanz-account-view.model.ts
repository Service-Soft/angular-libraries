/**
 * An account of a position, as the E-Bilanz shows it below the position.
 */
export type EBilanzAccountView = {
    /**
     * The number and the name of the account.
     */
    label: string,
    /**
     * The classes of the cell of its label, indented one level below its position.
     */
    labelClasses: string,
    /**
     * Its balance, formatted.
     */
    balance: string
};
