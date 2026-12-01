import { Component, computed, inject, input, InputSignal, OnInit, Signal, signal, WritableSignal } from '@angular/core';
import { BACKUP_CONFIG, BackupConfig, SftpLogin, TenantTransportsLabels } from '@service-soft/ngx-backup/api';
import { InputOption } from '@service-soft/ui/input';
import { InputChipsComponent, InputChipsCustomValue } from '@service-soft/ui/input-chips';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { S3_ADDRESSING_STYLES, S3AddressingStyle, TenantBackupTransportModel, TenantNextcloudTransportSettingsModel, TenantS3TransportSettingsModel, TenantSftpTransportSecretModel, TenantSftpTransportSettingsModel, TenantWebDavConnectionModel, TenantWebDavTransportSettingsModel, WebDavConnectionKind, ZIBRI_BACKUP_TRANSPORT_KINDS } from 'zibri-contract';

import { TenantTransportsUtilities } from './tenant-transports.utilities';

const DEFAULT_ADDRESSING_STYLE: S3AddressingStyle = 'virtual-hosted';

/**
 * What the form changing an SFTP server logs in with: a new password or private key, or the login it has.
 */
type SftpLoginChoice = SftpLogin | 'keep';

/**
 * The fields a kind shows: those of a bucket, of an SFTP server, or of a folder of a WebDAV server or a Nextcloud.
 */
type TransportFields = 's3' | 'sftp' | 'folder';

/**
 * The settings and the secret of the kind of a form of the storage of the tenant. Only used by that form.
 */
@Component({
    selector: 'ngx-backup-transport-settings-inputs',
    templateUrl: './transport-settings-inputs.component.html',
    imports: [
        InputChipsComponent,
        InputNumberComponent,
        InputSelectComponent,
        InputStringComponent,
        InputTextareaComponent
    ],
    host: { class: 'contents' }
})
export class TransportSettingsInputsComponent implements OnInit {
    /**
     * The kind of the transport of the form, undefined until the user chose one.
     */
    readonly kind: InputSignal<string | undefined> = input<string>();

    /**
     * The transport the form changes, whose settings the inputs start with, or undefined for the form adding one.
     */
    readonly transport: InputSignal<TenantBackupTransportModel | undefined> = input<TenantBackupTransportModel>();

    /**
     * The WebDAV connections of the tenant.
     */
    readonly connections: InputSignal<TenantWebDavConnectionModel[]> = input<TenantWebDavConnectionModel[]>([]);

    /**
     * The texts of the view.
     */
    protected readonly labels: TenantTransportsLabels = inject<BackupConfig>(BACKUP_CONFIG).labels.tenantTransports;

    /**
     * The names of the kinds the view knows, for the template.
     */
    protected readonly kinds: typeof ZIBRI_BACKUP_TRANSPORT_KINDS = ZIBRI_BACKUP_TRANSPORT_KINDS;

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
    protected readonly addressingStyle: WritableSignal<S3AddressingStyle | undefined> = signal(DEFAULT_ADDRESSING_STYLE);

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
     * Where the requests name a bucket, to choose from.
     */
    protected readonly addressingStyleOptions: InputOption<S3AddressingStyle>[] = S3_ADDRESSING_STYLES
        .map(style => ({ label: this.labels.addressingStyles[style], value: style }));

    /**
     * Whether the form changes a transport, whose secret is then kept unless the user sets a new one.
     */
    protected readonly isEditing: Signal<boolean> = computed(() => this.transport() != undefined);

    /**
     * The fields of the kind, or undefined for a kind the view doesn't know.
     */
    protected readonly fields: Signal<TransportFields | undefined> = computed(() => {
        const kind: string | undefined = this.kind();
        if (kind == undefined) {
            return undefined;
        }
        switch (kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                return 's3';
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                return 'sftp';
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV:
            case ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD: {
                return 'folder';
            }
            default: {
                return undefined;
            }
        }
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
     * The connections of the server the kind reaches its folder through.
     */
    protected readonly connectionOptions: Signal<InputOption<string>[]> = computed(() => {
        const kind: string | undefined = this.kind();
        const server: WebDavConnectionKind | undefined = kind == undefined ? undefined : TenantTransportsUtilities.findConnectionKind(kind);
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
        return this.kind() === ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD ? this.labels.nextcloudConnectionHint : this.labels.connectionHint;
    });

    // the settings as the inputs held them when the form opened, as json, which a change is compared against, so a
    // setting the form leaves as it is isn't sent and tested again
    private initialSettings: string | undefined;

    /**
     * Takes the id of a user or a group the user typed.
     * @param text - The text the user typed.
     * @returns The id, or undefined for blank text.
     */
    protected readonly toId: InputChipsCustomValue<string> = text => text.trim() === '' ? undefined : text.trim();

    /**
     * Fills the inputs with the settings of the transport the form changes.
     */
    ngOnInit(): void {
        const transport: TenantBackupTransportModel | undefined = this.transport();
        // the inputs of the form adding a transport start as they are declared
        if (transport == undefined) {
            return;
        }
        const { settings } = transport;
        this.endpoint.set(TenantTransportsUtilities.getString(settings, 'endpoint'));
        this.bucket.set(TenantTransportsUtilities.getString(settings, 'bucket'));
        this.region.set(TenantTransportsUtilities.getString(settings, 'region'));
        this.accessKeyId.set(TenantTransportsUtilities.getString(settings, 'accessKeyId'));
        this.prefix.set(TenantTransportsUtilities.getString(settings, 'prefix'));
        this.addressingStyle.set(S3_ADDRESSING_STYLES.find(style => style === settings['addressingStyle']) ?? DEFAULT_ADDRESSING_STYLE);
        this.host.set(TenantTransportsUtilities.getString(settings, 'host'));
        const port: unknown = settings['port'];
        this.port.set(typeof port === 'number' ? port : undefined);
        this.username.set(TenantTransportsUtilities.getString(settings, 'username'));
        this.hostKeyFingerprint.set(TenantTransportsUtilities.getString(settings, 'hostKeyFingerprint'));
        this.path.set(TenantTransportsUtilities.getString(settings, 'path'));
        this.login.set('keep');
        const connectionId: string = TenantTransportsUtilities.getString(settings, 'connectionId');
        this.connectionId.set(connectionId === '' ? undefined : connectionId);
        this.folder.set(TenantTransportsUtilities.getString(settings, 'folder'));
        this.sharedWithUsers.set(TenantTransportsUtilities.getStrings(settings, 'sharedWithUsers'));
        this.sharedWithGroups.set(TenantTransportsUtilities.getStrings(settings, 'sharedWithGroups'));
        const initial: Record<string, unknown> | undefined = this.resolveKindSettings(transport.kind);
        this.initialSettings = initial == undefined ? undefined : JSON.stringify(initial);
    }

    /**
     * Resolves the settings of the inputs for the kind.
     * @returns The settings, or undefined for a kind the view doesn't know.
     */
    resolveSettings(): Record<string, unknown> | undefined {
        const kind: string | undefined = this.kind();
        return kind == undefined ? undefined : this.resolveKindSettings(kind);
    }

    /**
     * Resolves the settings of the inputs for the kind when one of them changed since the form opened.
     * @returns The settings, or undefined when none changed or for a kind the view doesn't know.
     */
    resolveChangedSettings(): Record<string, unknown> | undefined {
        const settings: Record<string, unknown> | undefined = this.resolveSettings();
        return settings == undefined || JSON.stringify(settings) === this.initialSettings ? undefined : settings;
    }

    /**
     * Resolves the secret of the inputs for the kind: all of it when a transport is added, and in the form changing one
     * only what the user set, as the api never answers the secret it has.
     * @returns The secret, or undefined to keep the one the transport has, or for a kind the view doesn't know.
     */
    resolveSecret(): Record<string, unknown> | undefined {
        const kind: string | undefined = this.kind();
        return kind == undefined ? undefined : this.resolveKindSecret(kind);
    }

    private resolveKindSettings(kind: string): Record<string, unknown> | undefined {
        switch (kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                const settings: TenantS3TransportSettingsModel = {
                    endpoint: this.endpoint().trim(),
                    bucket: this.bucket().trim(),
                    region: this.region().trim(),
                    accessKeyId: this.accessKeyId().trim(),
                    // eslint-disable-next-line unicorn/no-null -- the api clears the folder of a bucket with null
                    prefix: this.prefix().trim() === '' ? null : this.prefix().trim(),
                    addressingStyle: this.addressingStyle() ?? DEFAULT_ADDRESSING_STYLE
                };
                return settings;
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                const settings: TenantSftpTransportSettingsModel = {
                    host: this.host().trim(),
                    // eslint-disable-next-line unicorn/no-null -- the api clears the port of an SFTP server with null
                    port: this.port() ?? null,
                    username: this.username().trim(),
                    hostKeyFingerprint: this.hostKeyFingerprint().trim(),
                    path: this.path().trim()
                };
                return settings;
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV: {
                const settings: TenantWebDavTransportSettingsModel = {
                    connectionId: this.connectionId() ?? '',
                    folder: this.folder().trim()
                };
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

    private resolveKindSecret(kind: string): Record<string, unknown> | undefined {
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

    // a password, or a private key with its passphrase if it has one, or undefined to keep the login the server has
    private resolveSftpSecret(): TenantSftpTransportSecretModel | undefined {
        switch (this.login()) {
            case 'password': {
                return { password: this.password() };
            }
            case 'privateKey': {
                const privateKey: string = this.privateKey();
                return this.passphrase() === '' ? { privateKey } : { privateKey, passphrase: this.passphrase() };
            }
            case 'keep':
            case undefined: {
                return undefined;
            }
        }
    }
}