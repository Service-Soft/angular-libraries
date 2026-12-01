import { EBilanzPositionView } from './e-bilanz-position-view.model';

/**
 * A statement of the E-Bilanz, like its balance sheet, with its positions in their order.
 */
export type EBilanzStatementView = {
    /**
     * The name of the statement in the api, like `balanceSheet`.
     */
    name: string,
    /**
     * What it is called.
     */
    label: string,
    /**
     * Its positions.
     */
    positions: EBilanzPositionView[]
};
