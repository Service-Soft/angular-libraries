import { DataListItem } from '@service-soft/ui/data-list';

import { StatementPositionView } from './statement-position-view.model';

/**
 * A balance sheet or an income statement as it shows.
 */
export type StatementView = {
    /**
     * What the form of the statement is called, the caption of its table.
     */
    label: string,
    /**
     * Whether its fiscal year is closed, which makes it final.
     */
    closed: boolean,
    /**
     * The header of the column of the fiscal year, like its last day.
     */
    currentLabel: string,
    /**
     * The header of the column of the fiscal year before, or undefined for a statement without one.
     */
    previousLabel: string | undefined,
    /**
     * Its positions in their order, each followed by the accounts reported in it.
     */
    positions: StatementPositionView[],
    /**
     * The accounts with a balance in none of its positions, each its number and name with its amount.
     */
    unmapped: DataListItem[],
    /**
     * The result of the fiscal year, formatted.
     */
    result: string
};