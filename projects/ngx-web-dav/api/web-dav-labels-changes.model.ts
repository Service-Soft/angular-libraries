import { WebDavLabels } from './web-dav-labels.model';

/**
 * The texts of the views to change, by the view that shows them. Each text left out keeps its default.
 */
export type WebDavLabelsChanges = {
    [View in keyof WebDavLabels]?: Partial<WebDavLabels[View]>
};
