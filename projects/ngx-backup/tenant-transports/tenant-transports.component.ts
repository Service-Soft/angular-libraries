import { booleanAttribute, Component, computed, inject, input, InputSignalWithTransform, resource, ResourceRef, Signal } from '@angular/core';
import { BACKUP_CONFIG, BackupConfig, TenantTransportsLabels } from '@service-soft/ngx-backup/api';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { TenantWebDavConnectionModel } from 'zibri-contract';

import { BackupTransportEntityService } from './backup-transport-entity.service';
import { BackupTransport } from './backup-transport.entity';
import { TenantTransportsUtilities } from './tenant-transports.utilities';

/**
 * The storage the tenant keeps its backups on, at the api of provideBackupConfig: `<ngx-backup-tenant-transports
 * canManage />`. A table shows each by its name, its kind and where it keeps the backups; its dialog shows its settings,
 * never its secret. With `canManage`, like `backup-transports.manage`, the user adds storage of the kinds the api
 * offers, a bucket, an SFTP server, or a folder of a WebDAV server or a Nextcloud through a connection of
 * `@service-soft/ngx-web-dav`, which the api adds once it wrote to it, changes it and its write-only secret, and removes
 * it after a question. What the api refuses, like a secret the storage refused or backups still stored on it, goes to
 * the ErrorHandler.
 */
@Component({
    selector: 'ngx-backup-tenant-transports',
    templateUrl: './tenant-transports.component.html',
    imports: [EmptyStateComponent, EntityTableComponent],
    // here rather than in the root, so it reads with the services of the configs of where it is used. The forms of its
    // dialogs find it through the table, which opens them with its injector.
    providers: [BackupTransportEntityService],
    host: { class: 'block' }
})
export class TenantTransportsComponent {
    private readonly config: BackupConfig = inject(BACKUP_CONFIG);

    /**
     * Whether the user adds, changes and removes storage, like with `backup-transports.manage`. The default comes from
     * provideBackupConfig.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManage, { transform: booleanAttribute });

    /**
     * The texts of the view.
     */
    protected readonly labels: TenantTransportsLabels = this.config.labels.tenantTransports;

    /**
     * The level of the heading of the view, the label of its table.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * Reads and changes the transports.
     */
    protected readonly service: BackupTransportEntityService = inject(BackupTransportEntityService);

    // only a user who adds storage chooses a kind
    private readonly kinds: ResourceRef<InputOption<string>[] | undefined> = resource({
        params: () => this.canManage() ? true : undefined,
        loader: async () => await this.service.resolveKindOptions()
    });

    /**
     * Whether the button adding storage shows: with canManage, and a kind to add.
     */
    protected readonly canAdd: Signal<boolean> = computed(() => {
        return this.canManage() && this.kinds.hasValue() && (this.kinds.value() ?? []).length > 0;
    });

    /**
     * The columns: the name, the kind in words, and where the storage keeps the backups.
     */
    protected readonly columns: Signal<EntityTableColumnInput<BackupTransport>[]> = computed(() => {
        const connections: TenantWebDavConnectionModel[] = this.service.connections();
        return [
            'name',
            { key: 'kind', value: transport => this.service.getKindLabel(transport.kind) },
            {
                key: 'settings',
                label: this.labels.location,
                value: transport => TenantTransportsUtilities.resolveLocation(transport.kind, transport.settings, connections)
            }
        ];
    });

    /**
     * The heading of the dialog of a storage: its name.
     * @param transport - The storage.
     * @returns The name.
     */
    protected readonly resolveEditTitle: (transport: BackupTransport) => string = transport => transport.name;

    /**
     * The question before a storage is removed.
     * @param transport - The storage.
     * @returns The question, with its name.
     */
    protected readonly resolveDeleteTitle: (transport: BackupTransport) => string = transport => this.labels.deleteQuestion(transport.name);
}