import { BookkeepingLabels } from './bookkeeping-labels.model';

/**
 * The texts of the views to change, by the view that shows them. Each text left out keeps its default.
 */
export type BookkeepingLabelsChanges = {
    [View in keyof BookkeepingLabels]?: Partial<BookkeepingLabels[View]>
};
