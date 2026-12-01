import { BackupConfig } from './backup-config.model';
import { BackupLabelsChanges } from './backup-labels-changes.model';

/**
 * The values to change in the config of the backups. Everything is optional, including every single label, but the
 * requests need their url once.
 */
export type BackupConfigChanges = Partial<Omit<BackupConfig, 'baseUrl' | 'labels'>> & {
    /**
     * The url of the backup transport routes of your api, like 'https://api.example.com/backup-transports'.
     */
    baseUrl?: string,
    /**
     * The labels to change, by the view that shows them.
     */
    labels?: BackupLabelsChanges
};
