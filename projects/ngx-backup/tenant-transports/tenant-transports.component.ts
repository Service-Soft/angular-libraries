import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, booleanAttribute, Component, computed, ElementRef, inject, Injector, input, InputSignalWithTransform, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { BACKUP_CONFIG, BackupConfig, BackupTransportsService, TenantTransportsLabels } from '@service-soft/ngx-backup/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { WEB_DAV_CONFIG, WebDavConfig, WebDavConnectionsService } from '@service-soft/ngx-web-dav/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ErrorResponseBody, NewTenantBackupTransportModel, S3_ADDRESSING_STYLES, S3AddressingStyle, TenantBackupTransportChangeModel, TenantBackupTransportKindModel, TenantBackupTransportModel, TenantWebDavConnectionModel, ZIBRI_BACKUP_TRANSPORT_KINDS } from 'zibri-contract';

import { TenantTransportsUtilities } from './tenant-transports.utilities';
import { TransportClick } from './transport-click.model';
import { TransportDetail } from './transport-detail.model';
import { TransportFormComponent } from './transport-form.component';
import { TransportListComponent } from './transport-list.component';
import { TransportRow } from './transport-row.model';

// the sections of a view are headed one level below it, and a heading of level 6 has no level below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

// tells the ids of several views on one page apart
let nextId: number = 0;

/**
 * The form adding a transport.
 */
type AddForm = {
    /**
     * What the form does.
     */
    kind: 'add'
};

/**
 * The form changing a transport.
 */
type EditForm = {
    /**
     * What the form does.
     */
    kind: 'edit',
    /**
     * The transport it changes.
     */
    transport: TenantBackupTransportModel
};

/**
 * The form that shows.
 */
type TransportForm = AddForm | EditForm;

/**
 * The storage the tenant keeps its backups on, at the api of provideBackupConfig: `<ngx-backup-tenant-transports
 * canManage />`. Each shows its name, its kind and its settings, never its secret. With `canManage`, like
 * `backup-transports.manage`, the user adds storage of the kinds the api offers, a bucket, an SFTP server, or a folder of
 * a WebDAV server or a Nextcloud through a connection of `@service-soft/ngx-web-dav`, which the api adds once it wrote to
 * it, changes it and its write-only secret, and removes it after a question. What the api refuses, like a secret the
 * storage refused or backups still stored on it, shows its message.
 */
@Component({
    selector: 'ngx-backup-tenant-transports',
    templateUrl: './tenant-transports.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        HeadingComponent,
        LoadingDirective,
        TransportFormComponent,
        TransportListComponent
    ],
    host: { class: 'block' }
})
export class TenantTransportsComponent {
    /**
     * The config of the backups.
     */
    protected readonly config: BackupConfig = inject(BACKUP_CONFIG);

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
     * The level of the heading of the view.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of the transports and the form adding one.
     */
    protected readonly sectionLevel: HeadingLevel = SECTION_LEVELS[this.config.headingLevel];

    /**
     * The form that shows, or undefined for none.
     */
    protected readonly form: WritableSignal<TransportForm | undefined> = signal(undefined);

    /**
     * Whether the form waits for the api, which tests the transport first.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused what the form sent, one paragraph each, or none.
     */
    protected readonly formError: WritableSignal<string[]> = signal([]);

    /**
     * Why the api refused removing a transport, one paragraph each, or none.
     */
    protected readonly error: WritableSignal<string[]> = signal([]);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly transportsService: BackupTransportsService = inject(BackupTransportsService);

    private readonly webDavConfig: WebDavConfig = inject(WEB_DAV_CONFIG);

    private readonly webDavConnectionsService: WebDavConnectionsService = inject(WebDavConnectionsService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly idPrefix: string = `ngx-backup-tenant-transports-${nextId++}`;

    private readonly addButton: Signal<ElementRef<HTMLButtonElement> | undefined> = viewChild('addButton', { read: ElementRef });

    // the button that opened the form, which gets the focus back once it closes
    private opener: HTMLElement | undefined;

    // changes of this view update it in place rather than loading it again, so the list and the focus in it stay
    private readonly transports: ResourceRef<TenantBackupTransportModel[] | undefined> = resource({
        loader: async () => await this.transportsService.resolveTransports()
    });

    // only the forms adding a transport choose a kind
    private readonly offeredKinds: ResourceRef<TenantBackupTransportKindModel[] | undefined> = resource({
        params: () => this.canManage() ? true : undefined,
        loader: async () => await this.transportsService.resolveKinds()
    });

    // loaded again after every change of the connections in the app, like one added in the connections view. Without the
    // url of the connection routes there are none, and a folder of a WebDAV server or a Nextcloud can't be added
    private readonly connectionsResource: ResourceRef<TenantWebDavConnectionModel[] | undefined> = resource({
        params: () => this.webDavConfig.baseUrl == undefined ? undefined : { revision: this.webDavConnectionsService.revision() },
        loader: async () => await this.webDavConnectionsService.resolveConnections()
    });

    /**
     * The connections of the tenant, none for a user who may not list them: the list then shows a connection by its id.
     */
    protected readonly connections: Signal<TenantWebDavConnectionModel[]> = computed(() => {
        return this.connectionsResource.hasValue() ? this.connectionsResource.value() ?? [] : [];
    });

    /**
     * Whether the transports are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.transports.isLoading() || this.offeredKinds.isLoading());

    /**
     * Whether the transports couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.transports.error() != undefined || this.offeredKinds.error() != undefined;
    });

    /**
     * The kinds a transport can be added of: those the api offers that the view knows, and a folder of a WebDAV server or
     * a Nextcloud only in an app with the WebDAV connections.
     */
    protected readonly kindOptions: Signal<InputOption<string>[]> = computed(() => {
        const offered: TenantBackupTransportKindModel[] = this.offeredKinds.hasValue() ? this.offeredKinds.value() ?? [] : [];
        return offered
            .filter(kind => TenantTransportsUtilities.isKnownKind(kind.name)
                && (TenantTransportsUtilities.findConnectionKind(kind.name) == undefined || this.webDavConfig.baseUrl != undefined))
            .map(kind => ({ label: this.resolveKindLabel(kind.name), value: kind.name }));
    });

    /**
     * Whether the button adding a transport shows: with canManage, and a kind to add.
     */
    protected readonly canAdd: Signal<boolean> = computed(() => this.canManage() && this.kindOptions().length > 0);

    /**
     * Whether the form adding a transport shows.
     */
    protected readonly adding: Signal<boolean> = computed(() => this.form()?.kind === 'add');

    /**
     * The transports as they show, by name.
     */
    protected readonly rows: Signal<TransportRow[]> = computed(() => {
        const transports: TenantBackupTransportModel[] = this.transports.hasValue() ? this.transports.value() ?? [] : [];
        const form: TransportForm | undefined = this.form();
        return transports.map(transport => ({
            transport,
            kind: this.resolveKindLabel(transport.kind),
            details: this.resolveDetails(transport),
            headingId: `${this.idPrefix}-${transport.id}`,
            editing: form?.kind === 'edit' && form.transport.id === transport.id
        }));
    });

    /**
     * Whether the view says there are no transports: once they loaded.
     */
    protected readonly isEmpty: Signal<boolean> = computed(() => this.transports.hasValue() && !this.rows().length);

    /**
     * Shows the empty form adding a transport, or hides it.
     * @param event - The click on the button that toggles it.
     */
    protected toggleAdd(event: Event): void {
        if (this.adding()) {
            this.closeForm();
            return;
        }
        this.open({ kind: 'add' }, event);
    }

    /**
     * Shows the form changing a transport, filled with its name and settings, or hides it.
     * @param click - The click on the button that toggles it, with its transport.
     */
    protected toggleEdit(click: TransportClick): void {
        const { transport, event } = click;
        const form: TransportForm | undefined = this.form();
        if (form?.kind === 'edit' && form.transport.id === transport.id) {
            this.closeForm();
            return;
        }
        this.open({ kind: 'edit', transport }, event);
    }

    /**
     * Hides the form without saving it, and gives the focus back to the button that opened it.
     */
    protected closeForm(): void {
        this.form.set(undefined);
        this.formError.set([]);
        const opener: HTMLElement | undefined = this.opener;
        this.focusAfterRender(() => opener);
    }

    /**
     * Adds the transport of the form, which the api tests first.
     * @param transport - The transport of the form.
     */
    protected async add(transport: NewTenantBackupTransportModel): Promise<void> {
        await this.send(async () => {
            const created: TenantBackupTransportModel = await this.transportsService.createTransport(transport);
            this.transports.update(transports => this.sorted([...transports ?? [], created]));
            return this.labels.added(created.name);
        });
    }

    /**
     * Saves what of the form differs from the transport. Changed settings and a new secret are tested by the api.
     * @param change - What of the form differs from the transport, empty for nothing.
     */
    protected async save(change: TenantBackupTransportChangeModel): Promise<void> {
        const form: TransportForm | undefined = this.form();
        if (form?.kind !== 'edit') {
            return;
        }
        if (!Object.keys(change).length) {
            this.closeForm();
            return;
        }
        await this.send(async () => {
            const saved: TenantBackupTransportModel = await this.transportsService.updateTransport(form.transport.id, change);
            this.transports.update(transports => this.sorted(
                (transports ?? []).map(candidate => candidate.id === saved.id ? saved : candidate)
            ));
            return this.labels.saved(saved.name);
        });
    }

    /**
     * Removes a transport, after asking. The api refuses it while backups are stored on it, and names them.
     * @param transport - The transport.
     */
    protected async delete(transport: TenantBackupTransportModel): Promise<void> {
        this.error.set([]);
        this.announcement.set('');
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, {
            title: this.labels.deleteQuestion(transport.name),
            paragraphs: [this.labels.deleteWarning],
            confirmButtonLabel: this.labels.delete,
            cancelButtonLabel: this.labels.cancel,
            confirmButtonColor: 'error'
        }).closed;
        if (confirmed !== true) {
            return;
        }
        try {
            await this.transportsService.deleteTransport(transport.id);
        }
        catch (error) {
            this.error.set(this.resolveErrorParagraphs(error));
            return;
        }
        this.transports.update(transports => transports?.filter(candidate => candidate.id !== transport.id));
        const form: TransportForm | undefined = this.form();
        if (form?.kind === 'edit' && form.transport.id === transport.id) {
            this.form.set(undefined);
        }
        this.announcement.set(this.labels.deleted(transport.name));
        // the button that was focused is gone with its row
        this.focusAfterRender(() => this.addButton()?.nativeElement ?? this.element.querySelector<HTMLElement>('li button') ?? undefined);
    }

    // every form starts anew, empty or filled with the transport it changes, as it shows
    private open(form: TransportForm, event: Event): void {
        // Safari doesn't focus a button that is clicked, so it is the target of the click rather than the active element
        this.opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined;
        this.formError.set([]);
        this.error.set([]);
        this.form.set(form);
        // only one form shows at a time
        this.focusAfterRender(() => this.element.querySelector<HTMLElement>('form input, form select') ?? undefined);
    }

    // a change the form sends: what the api refuses shows in the form, which stays; what it does is announced, and the
    // form closes
    private async send(change: () => Promise<string>): Promise<void> {
        if (this.saving()) {
            return;
        }
        this.saving.set(true);
        this.formError.set([]);
        this.announcement.set(this.labels.testing);
        try {
            const announcement: string = await change();
            this.closeForm();
            this.announcement.set(announcement);
        }
        catch (error) {
            this.announcement.set('');
            this.formError.set(this.resolveErrorParagraphs(error));
        }
        finally {
            this.saving.set(false);
        }
    }

    /**
     * Resolves the settings of a transport in words: those of the kinds the view knows each with its label, and those of
     * another kind as they are.
     * @param transport - The transport.
     * @returns The settings.
     */
    private resolveDetails(transport: TenantBackupTransportModel): TransportDetail[] {
        const { settings } = transport;
        switch (transport.kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                const addressingStyle: unknown = settings['addressingStyle'];
                const style: S3AddressingStyle | undefined = S3_ADDRESSING_STYLES.find(candidate => candidate === addressingStyle);
                const prefix: string = TenantTransportsUtilities.getString(settings, 'prefix');
                return [
                    { label: this.labels.endpoint, value: TenantTransportsUtilities.getString(settings, 'endpoint') },
                    { label: this.labels.bucket, value: TenantTransportsUtilities.getString(settings, 'bucket') },
                    { label: this.labels.region, value: TenantTransportsUtilities.getString(settings, 'region') },
                    { label: this.labels.prefix, value: prefix || this.labels.topOfBucket },
                    { label: this.labels.addressingStyle, value: style == undefined ? '' : this.labels.addressingStyles[style] },
                    { label: this.labels.accessKeyId, value: TenantTransportsUtilities.getString(settings, 'accessKeyId') }
                ];
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                const port: unknown = settings['port'];
                return [
                    { label: this.labels.host, value: TenantTransportsUtilities.getString(settings, 'host') },
                    { label: this.labels.port, value: typeof port === 'number' ? String(port) : this.labels.defaultPort },
                    { label: this.labels.username, value: TenantTransportsUtilities.getString(settings, 'username') },
                    { label: this.labels.path, value: TenantTransportsUtilities.getString(settings, 'path') },
                    { label: this.labels.hostKeyFingerprint, value: TenantTransportsUtilities.getString(settings, 'hostKeyFingerprint') }
                ];
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV:
            case ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD: {
                return this.resolveFolderDetails(transport);
            }
            default: {
                return Object.entries(settings).map(([label, value]) => ({
                    label,
                    value: typeof value === 'string' ? value : JSON.stringify(value)
                }));
            }
        }
    }

    // the connection and the folder of a WebDAV server or a Nextcloud, and who the folder of a Nextcloud is shared with
    private resolveFolderDetails(transport: TenantBackupTransportModel): TransportDetail[] {
        const { settings } = transport;
        const connectionId: string = TenantTransportsUtilities.getString(settings, 'connectionId');
        const connection: TenantWebDavConnectionModel | undefined = this.connections().find(candidate => candidate.id === connectionId);
        const details: TransportDetail[] = [
            { label: this.labels.connection, value: connection?.name ?? connectionId },
            { label: this.labels.folder, value: TenantTransportsUtilities.getString(settings, 'folder') || this.labels.folderOfConnection }
        ];
        if (transport.kind === ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV) {
            return details;
        }
        const users: string = TenantTransportsUtilities.getStrings(settings, 'sharedWithUsers').join(', ');
        const groups: string = TenantTransportsUtilities.getStrings(settings, 'sharedWithGroups').join(', ');
        return [
            ...details,
            { label: this.labels.sharedWithUsers, value: users || this.labels.nobody },
            { label: this.labels.sharedWithGroups, value: groups || this.labels.nobody }
        ];
    }

    private resolveKindLabel(kind: string): string {
        return this.labels.kinds[kind] ?? kind;
    }

    private sorted(transports: TenantBackupTransportModel[]): TenantBackupTransportModel[] {
        return transports.sort((a, b) => a.name.localeCompare(b.name));
    }

    private focusAfterRender(findElement: () => HTMLElement | undefined): void {
        afterNextRender({ write: () => findElement()?.focus() }, { injector: this.injector });
    }

    // the paragraphs of the message of the api, all of them, like each backup stored on a transport
    private resolveErrorParagraphs(error: unknown): string[] {
        if (!(error instanceof HttpErrorResponse)) {
            throw error;
        }
        const body: ErrorResponseBody | undefined = ErrorResponseUtilities.findErrorResponseBody(error);
        if (body == undefined) {
            return [this.labels.requestFailed];
        }
        return body.paragraphs.length ? body.paragraphs : [body.message];
    }
}