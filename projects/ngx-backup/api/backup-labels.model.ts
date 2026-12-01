import { TenantTransportsLabels } from './tenant-transports-labels.model';

/**
 * The texts of the views of the backups, to translate them, by the view that shows them.
 */
export type BackupLabels = {
    /**
     * The texts of the storage the tenant keeps its backups on.
     */
    tenantTransports: TenantTransportsLabels
};
