import { BackupLabels } from './backup-labels.model';

/**
 * The texts of the views to change, by the view that shows them. Each text left out keeps its default.
 */
export type BackupLabelsChanges = {
    [View in keyof BackupLabels]?: Partial<BackupLabels[View]>
};
