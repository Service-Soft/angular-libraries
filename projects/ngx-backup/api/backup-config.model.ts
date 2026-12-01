import { HeadingLevel } from '@service-soft/ui/heading';

import { BackupLabels } from './backup-labels.model';

/**
 * Where the backup transports of the tenant are, and the values their views use.
 */
export type BackupConfig = {
    /**
     * The url of the backup transport routes of your api, like 'https://api.example.com/backup-transports'. Undefined
     * until provideBackupConfig sets it, which every request needs.
     */
    baseUrl: string | undefined,
    /**
     * Whether the user may add, change and remove the storage of the backups, like with `backup-transports.manage`,
     * which the view shows its forms by while its `canManage` isn't set. False by default.
     */
    canManage: boolean,
    /**
     * The level of the headings of the views. Their sections are headed one level below.
     */
    headingLevel: HeadingLevel,
    /**
     * The texts of the views.
     */
    labels: BackupLabels
};
