import { ProjectsLabels } from './projects-labels.model';

/**
 * The texts of the views to change, by the view that shows them. Each text left out keeps its default.
 */
export type ProjectsLabelsChanges = {
    [View in keyof ProjectsLabels]?: Partial<ProjectsLabels[View]>
};
