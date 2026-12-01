import { Component, computed, inject, input, InputSignal, linkedSignal, output, OutputEmitterRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { BACKUP_CONFIG, BackupConfig, TenantTransportsLabels } from '@service-soft/ngx-backup/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { FormComponent } from '@service-soft/ui/form';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { NewTenantBackupTransportModel, TenantBackupTransportChangeModel, TenantBackupTransportModel, TenantWebDavConnectionModel, ZIBRI_BACKUP_TRANSPORT_LIMITS } from 'zibri-contract';

import { TenantTransportsUtilities } from './tenant-transports.utilities';
import { TransportSettingsInputsComponent } from './transport-settings-inputs.component';

/**
 * The form adding a transport to the storage of the tenant, or changing one. Only used by the storage of the tenant.
 */
@Component({
    selector: 'ngx-backup-transport-form',
    templateUrl: './transport-form.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        FormComponent,
        InputSelectComponent,
        InputStringComponent,
        TransportSettingsInputsComponent
    ],
    host: { class: 'contents' }
})
export class TransportFormComponent {
    /**
     * The transport the form changes, or undefined for the form adding one.
     */
    readonly transport: InputSignal<TenantBackupTransportModel | undefined> = input<TenantBackupTransportModel>();

    /**
     * The kinds a transport can be added of.
     */
    readonly kindOptions: InputSignal<InputOption<string>[]> = input<InputOption<string>[]>([]);

    /**
     * The WebDAV connections of the tenant.
     */
    readonly connections: InputSignal<TenantWebDavConnectionModel[]> = input<TenantWebDavConnectionModel[]>([]);

    /**
     * Whether the form waits for the api, which tests the transport first.
     */
    readonly saving: InputSignal<boolean> = input(false);

    /**
     * Why the api refused what the form sent, one paragraph each, or none.
     */
    readonly error: InputSignal<string[]> = input<string[]>([]);

    /**
     * Emits the transport the form adds, once the user submitted it.
     */
    readonly created: OutputEmitterRef<NewTenantBackupTransportModel> = output<NewTenantBackupTransportModel>();

    /**
     * Emits what of the form differs from the transport it changes, once the user submitted it: its name, its settings
     * when one of them changed, and a new secret when the user set one. Empty when nothing did.
     */
    readonly changed: OutputEmitterRef<TenantBackupTransportChangeModel> = output<TenantBackupTransportChangeModel>();

    /**
     * Emits when the user closes the form without saving it.
     */
    readonly cancelled: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the view.
     */
    protected readonly labels: TenantTransportsLabels = inject<BackupConfig>(BACKUP_CONFIG).labels.tenantTransports;

    /**
     * The longest values the api takes.
     */
    protected readonly limits: typeof ZIBRI_BACKUP_TRANSPORT_LIMITS = ZIBRI_BACKUP_TRANSPORT_LIMITS;

    /**
     * The name of the form.
     */
    protected readonly name: WritableSignal<string> = linkedSignal(() => this.transport()?.name ?? '');

    /**
     * The kind of the form adding a transport, undefined until the user chose one.
     */
    protected readonly kind: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Whether the form changes a transport.
     */
    protected readonly isEditing: Signal<boolean> = computed(() => this.transport() != undefined);

    /**
     * The kind of the transport of the form.
     */
    protected readonly formKind: Signal<string | undefined> = computed(() => this.transport()?.kind ?? this.kind());

    /**
     * Whether the form changing a transport says how its secret is kept: for a kind the view knows the fields of.
     */
    protected readonly showsEditHint: Signal<boolean> = computed(() => {
        const transport: TenantBackupTransportModel | undefined = this.transport();
        return transport != undefined && TenantTransportsUtilities.isKnownKind(transport.kind);
    });

    private readonly settingsInputs: Signal<TransportSettingsInputsComponent> = viewChild.required(TransportSettingsInputsComponent);

    /**
     * Emits the transport of the form, or what of it changed.
     */
    protected submit(): void {
        const transport: TenantBackupTransportModel | undefined = this.transport();
        if (transport == undefined) {
            this.submitNew();
            return;
        }
        this.submitChange(transport);
    }

    private submitNew(): void {
        const kind: string | undefined = this.kind();
        const settings: Record<string, unknown> | undefined = this.settingsInputs().resolveSettings();
        const secret: Record<string, unknown> | undefined = this.settingsInputs().resolveSecret();
        // the select is required, so the form submits only once a kind the view knows is chosen
        if (kind == undefined || settings == undefined || secret == undefined) {
            return;
        }
        this.created.emit({ name: this.name().trim(), kind, settings, secret });
    }

    private submitChange(transport: TenantBackupTransportModel): void {
        const name: string = this.name().trim();
        const settings: Record<string, unknown> | undefined = this.settingsInputs().resolveChangedSettings();
        const secret: Record<string, unknown> | undefined = this.settingsInputs().resolveSecret();
        this.changed.emit({
            ...name === transport.name ? {} : { name },
            ...settings == undefined ? {} : { settings },
            ...secret == undefined ? {} : { secret }
        });
    }
}