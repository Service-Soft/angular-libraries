import { BankLabels } from './bank-labels.model';

/**
 * The texts of the views to change, by the view that shows them. Each text left out keeps its default.
 */
export type BankLabelsChanges = {
    [View in keyof BankLabels]?: Partial<BankLabels[View]>
};
