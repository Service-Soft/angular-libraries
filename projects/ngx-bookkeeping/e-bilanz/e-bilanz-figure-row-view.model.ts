import { EBilanzFigureView } from './e-bilanz-figure-view.model';

/**
 * A row of the statement of changes in fixed assets whose figures the user enters, as the preparation shows it.
 */
export type EBilanzFigureRowView = {
    /**
     * The element name of its position.
     */
    position: string,
    /**
     * The id of its group of inputs, which a finding links to.
     */
    id: string,
    /**
     * The legend of the group, with the label of its position.
     */
    legend: string,
    /**
     * The figures: those the books don't state, and those entered.
     */
    figures: EBilanzFigureView[]
};
