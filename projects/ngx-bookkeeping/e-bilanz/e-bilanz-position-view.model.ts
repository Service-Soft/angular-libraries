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
     * The element name of the position it is summed into, or null for one at the top.
     */
    parent: string | null,
    /**
     * The id of its row, which a finding links to.
     */
    id: string,
    /**
     * Its German label.
     */
    label: string,
    /**
     * The classes of its label: bold for a position with positions below it. The table indents it by its depth.
     */
    labelClasses: string,
    /**
     * Its amount, formatted, or a dash for one the books don't state.
     */
    amount: string,
    /**
     * Whether the books don't state it.
     */
    nil: boolean,
    /**
     * Whether a finding is about it, or about a position below it, so it shows in red.
     */
    needsChange: boolean,
    /**
     * Whether it shows them until the user chose otherwise: while it states an amount other than 0, or needs a change.
     */
    expandedByDefault: boolean,
    /**
     * The accounts its amount is made of.
     */
    accounts: EBilanzAccountView[]
};