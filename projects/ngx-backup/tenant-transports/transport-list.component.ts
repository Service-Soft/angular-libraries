import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { BACKUP_CONFIG, BackupConfig, TenantTransportsLabels } from '@service-soft/ngx-backup/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { TenantBackupTransportChangeModel, TenantBackupTransportModel, TenantWebDavConnectionModel } from 'zibri-contract';

import { TransportClick } from './transport-click.model';
import { TransportFormComponent } from './transport-form.component';
import { TransportRow } from './transport-row.model';

/**
 * The transports of the storage of the tenant, each with its settings, its buttons and the form changing it. Only used
 * by the storage of the tenant.
 */
@Component({
    selector: 'ngx-backup-transport-list',
    templateUrl: './transport-list.component.html',
    imports: [ButtonComponent, HeadingComponent, TransportFormComponent],
    host: { class: 'contents' }
})
export class TransportListComponent {
    /**
     * The transports as they show, by name.
     */
    readonly rows: InputSignal<TransportRow[]> = input.required<TransportRow[]>();

    /**
     * Whether the list says there are no transports: once they loaded.
     */
    readonly isEmpty: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user changes and removes the transports.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of the headings of the transports.
     */
    readonly sectionLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The WebDAV connections of the tenant.
     */
    readonly connections: InputSignal<TenantWebDavConnectionModel[]> = input<TenantWebDavConnectionModel[]>([]);

    /**
     * Whether the form changing a transport waits for the api.
     */
    readonly saving: InputSignal<boolean> = input(false);

    /**
     * Why the api refused what the form changing a transport sent, one paragraph each, or none.
     */
    readonly formError: InputSignal<string[]> = input<string[]>([]);

    /**
     * Emits when the user shows or hides the form changing a transport.
     */
    readonly editToggled: OutputEmitterRef<TransportClick> = output<TransportClick>();

    /**
     * Emits when the user wants to remove a transport.
     */
    readonly deleting: OutputEmitterRef<TenantBackupTransportModel> = output<TenantBackupTransportModel>();

    /**
     * Emits what of the form changing a transport differs from it, once the user submitted it.
     */
    readonly changed: OutputEmitterRef<TenantBackupTransportChangeModel> = output<TenantBackupTransportChangeModel>();

    /**
     * Emits when the user closes the form changing a transport without saving it.
     */
    readonly cancelled: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the view.
     */
    protected readonly labels: TenantTransportsLabels = inject<BackupConfig>(BACKUP_CONFIG).labels.tenantTransports;
}