import { EBilanzContentTab } from './e-bilanz-content-tab.type';
import { EBilanzStatementView } from './e-bilanz-statement-view.model';

/**
 * A tab of the content of the E-Bilanz with the statements it shows: the balance sheet, or the income statement with
 * the appropriation of profits.
 */
export type EBilanzStatementTabView = {
    /**
     * The value of the tab.
     */
    value: EBilanzContentTab,
    /**
     * What the tab is called.
     */
    label: string,
    /**
     * Its statements, in the order of the taxonomy.
     */
    statements: EBilanzStatementView[]
};
