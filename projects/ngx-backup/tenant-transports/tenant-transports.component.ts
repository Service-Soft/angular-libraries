import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, booleanAttribute, Component, computed, ElementRef, inject, Injector, input, InputSignalWithTransform, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { BACKUP_CONFIG, BackupConfig, BackupTransportsService, SftpLogin, TenantTransportsLabels } from '@service-soft/ngx-backup/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { WEB_DAV_CONFIG, WebDavConfig, WebDavConnectionsService } from '@service-soft/ngx-web-dav/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputChipsComponent, InputChipsCustomValue } from '@service-soft/ui/input-chips';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ErrorResponseBody, S3_ADDRESSING_STYLES, S3AddressingStyle, TenantBackupTransportChangeModel, TenantBackupTransportKindModel, TenantBackupTransportModel, TenantNextcloudTransportSettingsModel, TenantS3TransportSettingsModel, TenantSftpTransportSecretModel, TenantSftpTransportSettingsModel, TenantWebDavConnectionModel, TenantWebDavTransportSettingsModel, WebDavConnectionKind, ZIBRI_BACKUP_TRANSPORT_KINDS, ZIBRI_BACKUP_TRANSPORT_LIMITS } from 'zibri-contract';

// the sections of a view are headed one level below it, and a heading of level 6 has no level below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

// the kinds whose fields the view knows, and the server each reaches its folder through, if any. A kind of the app
// beyond them shows its settings as they are, and only its name changes here.
const KNOWN_KINDS: Record<string, WebDavConnectionKind | undefined> = {
    [ZIBRI_BACKUP_TRANSPORT_KINDS.S3]: undefined,
    [ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP]: undefined,
    [ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV]: WebDavConnectionKind.WEB_DAV,
    [ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD]: WebDavConnectionKind.NEXTCLOUD
};

// tells the ids of several views on one page apart
let nextId: number = 0;

/**
 * What the form changing an SFTP server logs in with: a new password or private key, or the login it has.
 */
type SftpLoginChoice = SftpLogin | 'keep';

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
    transport: TenantBackupTransportModel,
    /**
     * The settings as the form showed them when it opened, as json, which tells whether they changed.
     */
    initialSettings: string | undefined
};

/**
 * The form that shows.
 */
type TransportForm = AddForm | EditForm;

/**
 * A setting of a transport as it shows in the list.
 */
type TransportDetail = {
    /**
     * What it is.
     */
    label: string,
    /**
     * Its value, in words.
     */
    value: string
};

/**
 * A transport as it shows in the list.
 */
type TransportRow = {
    /**
     * The transport.
     */
    transport: TenantBackupTransportModel,
    /**
     * Its kind, in words.
     */
    kind: string,
    /**
     * Its settings, in words.
     */
    details: TransportDetail[],
    /**
     * The id of its heading, which describes its buttons.
     */
    headingId: string,
    /**
     * Whether the form changing it shows.
     */
    editing: boolean
};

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
        FormComponent,
        HeadingComponent,
        InputChipsComponent,
        InputNumberComponent,
        InputSelectComponent,
        InputStringComponent,
        InputTextareaComponent,
        LoadingDirective,
        NgTemplateOutlet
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
     * The longest values the api takes.
     */
    protected readonly limits: typeof ZIBRI_BACKUP_TRANSPORT_LIMITS = ZIBRI_BACKUP_TRANSPORT_LIMITS;

    /**
     * The names of the kinds the view knows, for the template.
     */
    protected readonly kinds: typeof ZIBRI_BACKUP_TRANSPORT_KINDS = ZIBRI_BACKUP_TRANSPORT_KINDS;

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
     * The name of the form.
     */
    protected readonly name: WritableSignal<string> = signal('');

    /**
     * The kind of the form adding a transport, undefined until the user chose one.
     */
    protected readonly kind: WritableSignal<string | undefined> = signal(undefined);

    /**
     * The endpoint of a bucket.
     */
    protected readonly endpoint: WritableSignal<string> = signal('');

    /**
     * The bucket.
     */
    protected readonly bucket: WritableSignal<string> = signal('');

    /**
     * The region of a bucket.
     */
    protected readonly region: WritableSignal<string> = signal('');

    /**
     * The id of the access key of a bucket.
     */
    protected readonly accessKeyId: WritableSignal<string> = signal('');

    /**
     * The folder in a bucket, empty for its top.
     */
    protected readonly prefix: WritableSignal<string> = signal('');

    /**
     * Where the requests name a bucket.
     */
    protected readonly addressingStyle: WritableSignal<S3AddressingStyle | undefined> = signal('virtual-hosted');

    /**
     * The secret access key of a bucket, never filled in by the view.
     */
    protected readonly secretAccessKey: WritableSignal<string> = signal('');

    /**
     * The host of an SFTP server.
     */
    protected readonly host: WritableSignal<string> = signal('');

    /**
     * The port of an SFTP server, undefined for 22.
     */
    protected readonly port: WritableSignal<number | undefined> = signal(undefined);

    /**
     * The user logging in to an SFTP server.
     */
    protected readonly username: WritableSignal<string> = signal('');

    /**
     * The fingerprint of the host key of an SFTP server.
     */
    protected readonly hostKeyFingerprint: WritableSignal<string> = signal('');

    /**
     * The folder on an SFTP server.
     */
    protected readonly path: WritableSignal<string> = signal('');

    /**
     * What an SFTP server is logged in to with.
     */
    protected readonly login: WritableSignal<SftpLoginChoice | undefined> = signal('password');

    /**
     * The password of an SFTP server, never filled in by the view.
     */
    protected readonly password: WritableSignal<string> = signal('');

    /**
     * The private key of an SFTP server, never filled in by the view.
     */
    protected readonly privateKey: WritableSignal<string> = signal('');

    /**
     * The passphrase of the private key, never filled in by the view.
     */
    protected readonly passphrase: WritableSignal<string> = signal('');

    /**
     * The WebDAV connection a folder is reached through.
     */
    protected readonly connectionId: WritableSignal<string | undefined> = signal(undefined);

    /**
     * The folder of a WebDAV server or a Nextcloud.
     */
    protected readonly folder: WritableSignal<string> = signal('');

    /**
     * The users the folder of a Nextcloud is shared with.
     */
    protected readonly sharedWithUsers: WritableSignal<string[]> = signal([]);

    /**
     * The groups the folder of a Nextcloud is shared with.
     */
    protected readonly sharedWithGroups: WritableSignal<string[]> = signal([]);

    /**
     * Takes the id of a user or a group the user typed.
     */
    protected readonly toId: InputChipsCustomValue<string> = text => text.trim() === '' ? undefined : text.trim();

    /**
     * Where the requests name a bucket, to choose from.
     */
    protected readonly addressingStyleOptions: InputOption<S3AddressingStyle>[] = S3_ADDRESSING_STYLES
        .map(style => ({ label: this.labels.addressingStyles[style], value: style }));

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
    private readonly connections: Signal<TenantWebDavConnectionModel[]> = computed(() => {
        return this.connectionsResource.hasValue() ? this.connectionsResource.value() ?? [] : [];
    });

    /**
     * Whether the transports are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.transports.isLoading() || this.offeredKinds.isLoading());

    /**
     * Whether the transports couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.transports.error() != undefined || this.offeredKinds.error() != undefined);

    /**
     * The kinds a transport can be added of: those the api offers that the view knows, and a folder of a WebDAV server or
     * a Nextcloud only in an app with the WebDAV connections.
     */
    protected readonly kindOptions: Signal<InputOption<string>[]> = computed(() => {
        const offered: TenantBackupTransportKindModel[] = this.offeredKinds.hasValue() ? this.offeredKinds.value() ?? [] : [];
        return offered
            .filter(kind => kind.name in KNOWN_KINDS && (KNOWN_KINDS[kind.name] == undefined || this.webDavConfig.baseUrl != undefined))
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
     * Whether the form that shows changes a transport, whose secret is then kept unless the user sets a new one.
     */
    protected readonly isEditing: Signal<boolean> = computed(() => this.form()?.kind === 'edit');

    /**
     * The kind of the transport of the form.
     */
    protected readonly formKind: Signal<string | undefined> = computed(() => {
        const form: TransportForm | undefined = this.form();
        return form?.kind === 'edit' ? form.transport.kind : this.kind();
    });

    /**
     * Whether the view knows the fields of the kind of the form.
     */
    protected readonly isKnownKind: Signal<boolean> = computed(() => {
        const kind: string | undefined = this.formKind();
        return kind != undefined && kind in KNOWN_KINDS;
    });

    /**
     * The ways an SFTP server can be logged in to, and in the form changing one, keeping the login it has.
     */
    protected readonly loginOptions: Signal<InputOption<SftpLoginChoice>[]> = computed(() => {
        const logins: InputOption<SftpLoginChoice>[] = [
            { label: this.labels.logins.password, value: 'password' },
            { label: this.labels.logins.privateKey, value: 'privateKey' }
        ];
        return this.isEditing() ? [{ label: this.labels.keepLogin, value: 'keep' }, ...logins] : logins;
    });

    /**
     * The connections of the server the kind of the form reaches its folder through.
     */
    protected readonly connectionOptions: Signal<InputOption<string>[]> = computed(() => {
        const kind: string | undefined = this.formKind();
        const server: WebDavConnectionKind | undefined = kind == undefined ? undefined : KNOWN_KINDS[kind];
        return this.connections()
            .filter(connection => connection.kind === server)
            .map(connection => ({ label: connection.name, value: connection.id }));
    });

    /**
     * The hint of the connection, which says when there is none to choose.
     */
    protected readonly connectionHint: Signal<string> = computed(() => {
        if (!this.connectionOptions().length) {
            return this.labels.noConnections;
        }
        return this.formKind() === ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD ? this.labels.nextcloudConnectionHint : this.labels.connectionHint;
    });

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
        this.open({ kind: 'add' }, undefined, event);
    }

    /**
     * Shows the form changing a transport, filled with its name and settings, or hides it.
     * @param transport - The transport.
     * @param event - The click on the button that toggles it.
     */
    protected toggleEdit(transport: TenantBackupTransportModel, event: Event): void {
        const form: TransportForm | undefined = this.form();
        if (form?.kind === 'edit' && form.transport.id === transport.id) {
            this.closeForm();
            return;
        }
        this.open({ kind: 'edit', transport, initialSettings: undefined }, transport, event);
    }

    /**
     * Hides the form without saving it, and gives the focus back to the button that opened it.
     */
    protected closeForm(): void {
        this.form.set(undefined);
        this.formError.set([]);
        this.clearSecrets();
        const opener: HTMLElement | undefined = this.opener;
        this.focusAfterRender(() => opener);
    }

    /**
     * Adds the transport of the form, which the api tests first.
     */
    protected async add(): Promise<void> {
        const kind: string | undefined = this.kind();
        const settings: Record<string, unknown> | undefined = kind == undefined ? undefined : this.resolveSettings(kind);
        const secret: Record<string, unknown> | undefined = kind == undefined ? undefined : this.resolveSecret(kind);
        // the select is required, so the form submits only once a kind the view knows is chosen
        if (kind == undefined || settings == undefined || secret == undefined) {
            return;
        }
        await this.send(async () => {
            const created: TenantBackupTransportModel = await this.transportsService.createTransport({ name: this.name().trim(), kind, settings, secret });
            this.transports.update(transports => this.sorted([...transports ?? [], created]));
            return this.labels.added(created.name);
        });
    }

    /**
     * Saves what of the form differs from the transport: its name, its settings when one of them changed, and a new
     * secret when the user set one. Changed settings and a new secret are tested by the api.
     */
    protected async save(): Promise<void> {
        const form: TransportForm | undefined = this.form();
        if (form?.kind !== 'edit') {
            return;
        }
        const { transport } = form;
        const name: string = this.name().trim();
        const settings: Record<string, unknown> | undefined = this.resolveSettings(transport.kind);
        const secret: Record<string, unknown> | undefined = this.resolveSecret(transport.kind);
        const change: TenantBackupTransportChangeModel = {
            ...name === transport.name ? {} : { name },
            ...settings == undefined || JSON.stringify(settings) === form.initialSettings ? {} : { settings },
            ...secret == undefined ? {} : { secret }
        };
        if (!Object.keys(change).length) {
            this.closeForm();
            return;
        }
        await this.send(async () => {
            const saved: TenantBackupTransportModel = await this.transportsService.updateTransport(transport.id, change);
            this.transports.update(transports => this.sorted((transports ?? []).map(candidate => candidate.id === saved.id ? saved : candidate)));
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

    private open(form: TransportForm, transport: TenantBackupTransportModel | undefined, event: Event): void {
        // Safari doesn't focus a button that is clicked, so it is the target of the click rather than the active element
        this.opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined;
        const settings: Record<string, unknown> = transport?.settings ?? {};
        this.name.set(transport?.name ?? '');
        this.kind.set(undefined);
        this.endpoint.set(this.readString(settings, 'endpoint'));
        this.bucket.set(this.readString(settings, 'bucket'));
        this.region.set(this.readString(settings, 'region'));
        this.accessKeyId.set(this.readString(settings, 'accessKeyId'));
        this.prefix.set(this.readString(settings, 'prefix'));
        this.addressingStyle.set(S3_ADDRESSING_STYLES.find(style => style === settings['addressingStyle']) ?? 'virtual-hosted');
        this.host.set(this.readString(settings, 'host'));
        const port: unknown = settings['port'];
        this.port.set(typeof port === 'number' ? port : undefined);
        this.username.set(this.readString(settings, 'username'));
        this.hostKeyFingerprint.set(this.readString(settings, 'hostKeyFingerprint'));
        this.path.set(this.readString(settings, 'path'));
        this.login.set(transport == undefined ? 'password' : 'keep');
        const connectionId: string = this.readString(settings, 'connectionId');
        this.connectionId.set(connectionId === '' ? undefined : connectionId);
        this.folder.set(this.readString(settings, 'folder'));
        this.sharedWithUsers.set(this.readStrings(settings, 'sharedWithUsers'));
        this.sharedWithGroups.set(this.readStrings(settings, 'sharedWithGroups'));
        this.clearSecrets();
        this.formError.set([]);
        this.error.set([]);
        // the settings as the form holds them, which a save compares against, so a setting the form leaves as it is
        // isn't sent and tested again
        const initial: Record<string, unknown> | undefined = transport == undefined ? undefined : this.resolveSettings(transport.kind);
        this.form.set(form.kind === 'edit' ? { ...form, initialSettings: initial == undefined ? undefined : JSON.stringify(initial) } : form);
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
     * Resolves the settings of the form for a kind the view knows.
     * @param kind - The kind.
     * @returns The settings, or undefined for a kind the view doesn't know.
     */
    private resolveSettings(kind: string): Record<string, unknown> | undefined {
        switch (kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                const settings: TenantS3TransportSettingsModel = {
                    endpoint: this.endpoint().trim(),
                    bucket: this.bucket().trim(),
                    region: this.region().trim(),
                    accessKeyId: this.accessKeyId().trim(),
                    prefix: this.prefix().trim() === '' ? null : this.prefix().trim(),
                    addressingStyle: this.addressingStyle() ?? 'virtual-hosted'
                };
                return settings;
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                const settings: TenantSftpTransportSettingsModel = {
                    host: this.host().trim(),
                    port: this.port() ?? null,
                    username: this.username().trim(),
                    hostKeyFingerprint: this.hostKeyFingerprint().trim(),
                    path: this.path().trim()
                };
                return settings;
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV: {
                const settings: TenantWebDavTransportSettingsModel = { connectionId: this.connectionId() ?? '', folder: this.folder().trim() };
                return settings;
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD: {
                const settings: TenantNextcloudTransportSettingsModel = {
                    connectionId: this.connectionId() ?? '',
                    folder: this.folder().trim(),
                    sharedWithUsers: this.sharedWithUsers(),
                    sharedWithGroups: this.sharedWithGroups()
                };
                return settings;
            }
            default: {
                return undefined;
            }
        }
    }

    /**
     * Resolves the secret of the form for a kind the view knows: all of it when a transport is added, and in the form
     * changing one only what the user set, as the api never answers the secret it has.
     * @param kind - The kind.
     * @returns The secret, or undefined to keep the one the transport has.
     */
    private resolveSecret(kind: string): Record<string, unknown> | undefined {
        const editing: boolean = this.isEditing();
        switch (kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                return editing && this.secretAccessKey() === '' ? undefined : { secretAccessKey: this.secretAccessKey() };
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                return this.resolveSftpSecret();
            }
            // the password is the one of the connection
            case ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV:
            case ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD: {
                return editing ? undefined : {};
            }
            default: {
                return undefined;
            }
        }
    }

    /**
     * Resolves the secret of an SFTP server of the form: a password, or a private key with its passphrase if it has one.
     * @returns The secret, or undefined to keep the login the server has.
     */
    private resolveSftpSecret(): TenantSftpTransportSecretModel | undefined {
        switch (this.login()) {
            case 'password': {
                return { password: this.password() };
            }
            case 'privateKey': {
                return this.passphrase() === '' ? { privateKey: this.privateKey() } : { privateKey: this.privateKey(), passphrase: this.passphrase() };
            }
            case 'keep':
            case undefined: {
                return undefined;
            }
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
                const style: S3AddressingStyle | undefined = S3_ADDRESSING_STYLES.find(candidate => candidate === settings['addressingStyle']);
                return [
                    { label: this.labels.endpoint, value: this.readString(settings, 'endpoint') },
                    { label: this.labels.bucket, value: this.readString(settings, 'bucket') },
                    { label: this.labels.region, value: this.readString(settings, 'region') },
                    { label: this.labels.prefix, value: this.readString(settings, 'prefix') || this.labels.topOfBucket },
                    { label: this.labels.addressingStyle, value: style == undefined ? '' : this.labels.addressingStyles[style] },
                    { label: this.labels.accessKeyId, value: this.readString(settings, 'accessKeyId') }
                ];
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                const port: unknown = settings['port'];
                return [
                    { label: this.labels.host, value: this.readString(settings, 'host') },
                    { label: this.labels.port, value: typeof port === 'number' ? String(port) : this.labels.defaultPort },
                    { label: this.labels.username, value: this.readString(settings, 'username') },
                    { label: this.labels.path, value: this.readString(settings, 'path') },
                    { label: this.labels.hostKeyFingerprint, value: this.readString(settings, 'hostKeyFingerprint') }
                ];
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV:
            case ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD: {
                const connectionId: string = this.readString(settings, 'connectionId');
                const details: TransportDetail[] = [
                    { label: this.labels.connection, value: this.connections().find(connection => connection.id === connectionId)?.name ?? connectionId },
                    { label: this.labels.folder, value: this.readString(settings, 'folder') || this.labels.folderOfConnection }
                ];
                if (transport.kind === ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV) {
                    return details;
                }
                return [
                    ...details,
                    { label: this.labels.sharedWithUsers, value: this.readStrings(settings, 'sharedWithUsers').join(', ') || this.labels.nobody },
                    { label: this.labels.sharedWithGroups, value: this.readStrings(settings, 'sharedWithGroups').join(', ') || this.labels.nobody }
                ];
            }
            default: {
                return Object.entries(settings).map(([label, value]) => ({ label, value: typeof value === 'string' ? value : JSON.stringify(value) }));
            }
        }
    }

    private resolveKindLabel(kind: string): string {
        return this.labels.kinds[kind] ?? kind;
    }

    private readString(settings: Record<string, unknown>, key: string): string {
        const value: unknown = settings[key];
        return typeof value === 'string' ? value : '';
    }

    private readStrings(settings: Record<string, unknown>, key: string): string[] {
        const value: unknown = settings[key];
        return Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
    }

    private clearSecrets(): void {
        this.secretAccessKey.set('');
        this.password.set('');
        this.privateKey.set('');
        this.passphrase.set('');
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
