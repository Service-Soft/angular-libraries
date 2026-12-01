import { EBilanzAccountView } from './e-bilanz-account-view.model';

/**
 * A position of the E-Bilanz as it shows.
 */
export type EBilanzPositionView = {
    /**
     * The element name of the position, like `bs.ass.currAss.cashEquiv.bank`.
     */
    name: string,
    /**
     * The id of its row, which a finding links to.
     */
    id: string,
    /**
     * Its German label.
     */
    label: string,
    /**
     * The classes of the cell of its label: indented by its depth, and bold for a position with positions below it.
     */
    labelClasses: string,
    /**
     * Its amount, formatted, or the text of NIL for one the books don't state.
     */
    amount: string,
    /**
     * Whether the books don't state it.
     */
    nil: boolean,
    /**
     * The accounts its amount is made of.
     */
    accounts: EBilanzAccountView[]
};
