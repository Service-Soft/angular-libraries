import { EBilanzFixedAssetValueView } from './e-bilanz-fixed-asset-value-view.model';

/**
 * A row of the statement of changes in fixed assets as it shows.
 */
export type EBilanzFixedAssetView = {
    /**
     * The element name of its position.
     */
    position: string,
    /**
     * The id of the row, which a finding links to.
     */
    id: string,
    /**
     * The German label of its position.
     */
    label: string,
    /**
     * The classes of the cell of its label, indented by the rows it is summed into.
     */
    labelClasses: string,
    /**
     * Whether a finding is about it, or about a row below it, so it shows in red.
     */
    needsChange: boolean,
    /**
     * The value of each column, in the order of the columns.
     */
    values: EBilanzFixedAssetValueView[]
};