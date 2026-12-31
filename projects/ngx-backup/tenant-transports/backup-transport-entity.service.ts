import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { computed, inject, Injectable, resource, ResourceRef, Signal } from '@angular/core';
import { BACKUP_CONFIG, BackupConfig, BackupTransportsService, TenantTransportsLabels } from '@service-soft/ngx-backup/api';
import { EntityListUtilities, EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { WEB_DAV_CONFIG, WebDavConfig, WebDavConnectionsService } from '@service-soft/ngx-web-dav/api';
import { InputOption } from '@service-soft/ui/input';
import { FilterConfig, OrderConfig, PaginationResult, S3_ADDRESSING_STYLES, S3AddressingStyle, TenantBackupTransportChangeModel, TenantBackupTransportModel, TenantNextcloudTransportSettingsModel, TenantS3TransportSettingsModel, TenantSftpTransportSecretModel, TenantSftpTransportSettingsModel, TenantWebDavConnectionModel, TenantWebDavTransportSettingsModel, WebDavConnectionKind, ZIBRI_BACKUP_TRANSPORT_KINDS } from 'zibri-contract';

import { BackupTransport } from './backup-transport.entity';
import { TenantTransportsUtilities } from './tenant-transports.utilities';

const DEFAULT_ADDRESSING_STYLE: S3AddressingStyle = 'virtual-hosted';

/**
 * Reads and writes the transports of the tenant for ngx-entity, through the BackupTransportsService: all of them at
 * once, which the table pages in the browser. It sends the settings of a kind the view knows as the api takes them,
 * a change only with what differs, so settings that stay aren't tested again, and a secret only when the user set one.
 * It also has the kinds a transport can be added of, and the WebDAV connections a folder is reached through.
 * `ngx-backup-tenant-transports` provides its own; provide it in the providers of a component of yours to use it there.
 */
@Injectable()
export class BackupTransportEntityService
    extends EntityService<BackupTransport, FilterConfig<BackupTransport>, OrderConfig<BackupTransport>> {
    private readonly config: BackupConfig = inject(BACKUP_CONFIG);

    private readonly labels: TenantTransportsLabels = this.config.labels.tenantTransports;

    private readonly transportsService: BackupTransportsService = inject(BackupTransportsService);

    private readonly webDavConfig: WebDavConfig = inject(WEB_DAV_CONFIG);

    private readonly webDavConnectionsService: WebDavConnectionsService = inject(WebDavConnectionsService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof BackupTransport = BackupTransport;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.config.baseUrl ?? '';

    // all of them at once
    override readonly paged: boolean = false;

    // by name
    override readonly order: false = false;

    // loaded again after every change of the connections in the app, like one added in the connections view. Without the
    // url of the connection routes there are none, and a folder of a WebDAV server or a Nextcloud can't be added
    private readonly connectionsResource: ResourceRef<TenantWebDavConnectionModel[] | undefined> = resource({
        params: () => this.webDavConfig.baseUrl == undefined ? undefined : { revision: this.webDavConnectionsService.revision() },
        loader: async () => await this.webDavConnectionsService.resolveConnections()
    });

    /**
     * The WebDAV connections of the tenant, none for a user who may not list them: a transport then names its connection
     * by its id.
     */
    readonly connections: Signal<TenantWebDavConnectionModel[]> = computed(() => {
        return this.connectionsResource.hasValue() ? this.connectionsResource.value() ?? [] : [];
    });

    override async resolvePage(
        query: EntityPageQuery<BackupTransport, FilterConfig<BackupTransport>, OrderConfig<BackupTransport>>
    ): Promise<PaginationResult<BackupTransport>> {
        const transports: BackupTransport[] = (await this.transportsService.resolveTransports())
            .map(model => this.resolveTransport(model))
            .sort((a, b) => a.name.localeCompare(b.name));
        return EntityListUtilities.resolvePage(transports, query, undefined);
    }

    /**
     * Resolves a transport by its id, from the list, as the api has no route of one.
     * @param id - The id.
     * @returns The transport, as the api has it now.
     */
    override async resolveById(id: string): Promise<BackupTransport> {
        const model: TenantBackupTransportModel | undefined = (await this.transportsService.resolveTransports())
            .find(candidate => candidate.id === id);
        if (model == undefined) {
            // like the answer of a route of one, after it was removed meanwhile, which the ErrorHandler says as it is
            // eslint-disable-next-line typescript/only-throw-error -- what HttpClient throws for an answer of 404
            throw new HttpErrorResponse({ status: HttpStatusCode.NotFound, url: `${this.baseUrl}/${id}` });
        }
        return this.resolveTransport(model);
    }

    /**
     * Adds a transport, which the api tests first.
     * @param values - The transport of the form.
     * @returns The transport as the api added it.
     */
    override async create(values: Partial<BackupTransport>): Promise<BackupTransport> {
        const kind: string = values.kind ?? '';
        const created: TenantBackupTransportModel = await this.transportsService.createTransport({
            name: values.name?.trim() ?? '',
            kind,
            settings: this.resolveSettings(kind, values.settings ?? {}) ?? {},
            // a folder is logged in to with the password of its connection
            secret: this.resolveSecret(kind, values.secret ?? {}) ?? {}
        });
        return this.resolveTransport(created);
    }

    /**
     * Changes a transport by what differs: its name, its settings when one of them changed, and its secret when the
     * user set a new one. Changed settings and a new secret are tested by the api.
     * @param original - The transport as it was loaded.
     * @param current - The transport with the user's changes.
     * @returns The transport as the api saved it, or the one it was when nothing changed.
     */
    override async update(original: BackupTransport, current: Partial<BackupTransport>): Promise<BackupTransport> {
        const name: string = (current.name ?? original.name).trim();
        const settings: Record<string, unknown> | undefined = this.resolveSettings(original.kind, current.settings ?? original.settings);
        const originalSettings: Record<string, unknown> | undefined = this.resolveSettings(original.kind, original.settings);
        const secret: Record<string, unknown> | undefined = this.resolveSecret(original.kind, current.secret ?? {});
        const change: TenantBackupTransportChangeModel = {
            ...name === original.name ? {} : { name },
            ...JSON.stringify(settings) === JSON.stringify(originalSettings) ? {} : { settings },
            ...secret == undefined ? {} : { secret }
        };
        return Object.keys(change).length
            ? this.resolveTransport(await this.transportsService.updateTransport(original.id, change))
            : original;
    }

    /**
     * Removes a transport. The api refuses it while backups are stored on it, and names them.
     * @param transport - The transport.
     */
    override async delete(transport: BackupTransport): Promise<void> {
        await this.transportsService.deleteTransport(transport.id);
    }

    /**
     * Gets what a transport is called: its name.
     * @param transport - The transport.
     * @returns The name, empty without one.
     */
    override getLabel(transport: Partial<BackupTransport>): string {
        return transport.name ?? '';
    }

    /**
     * Gets a kind in words.
     * @param kind - The name of the kind.
     * @returns Its label, or its name for a kind the view doesn't know.
     */
    getKindLabel(kind: string): string {
        return this.labels.kinds[kind] ?? kind;
    }

    /**
     * Resolves the kinds a transport can be added of: those the api offers that the view knows, and a folder of a
     * WebDAV server or a Nextcloud only in an app with the WebDAV connections.
     * @returns The kinds, by their labels.
     */
    async resolveKindOptions(): Promise<InputOption<string>[]> {
        return (await this.transportsService.resolveKinds())
            .filter(kind => TenantTransportsUtilities.isKnownKind(kind.name)
                && (TenantTransportsUtilities.findConnectionKind(kind.name) == undefined || this.webDavConfig.baseUrl != undefined))
            .map(kind => ({ label: this.getKindLabel(kind.name), value: kind.name }));
    }

    /**
     * Resolves the connections a folder of a server of a kind is reached through.
     * @param kind - The kind of the server.
     * @returns Its connections, by their names.
     */
    async resolveConnectionOptions(kind: WebDavConnectionKind): Promise<InputOption<string>[]> {
        return (await this.webDavConnectionsService.resolveConnections())
            .filter(connection => connection.kind === kind)
            .map(connection => ({ label: connection.name, value: connection.id }));
    }

    /**
     * Resolves the hint of the connection of a folder, which says when the tenant has none of the kind of its server.
     * @param kind - The kind of the server.
     * @returns The hint.
     */
    resolveConnectionHint(kind: WebDavConnectionKind): string {
        if (this.connectionsResource.hasValue() && !this.connections().some(connection => connection.kind === kind)) {
            return this.labels.noConnections;
        }
        return kind === WebDavConnectionKind.NEXTCLOUD ? this.labels.nextcloudConnectionHint : this.labels.connectionHint;
    }

    // what the form of a transport that exists starts with: a secret is never answered, so the one it has is kept
    private resolveTransport(model: TenantBackupTransportModel): BackupTransport {
        const { id, name, kind, settings } = model;
        switch (kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                return { id, name, kind, settings, secret: { stored: true } };
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                return { id, name, kind, settings, secret: { stored: true, login: 'keep' } };
            }
            default: {
                return { id, name, kind, settings };
            }
        }
    }

    // the settings of a kind the view knows, as the api takes them, or undefined for another kind
    private resolveSettings(kind: string, settings: Record<string, unknown>): Record<string, unknown> | undefined {
        const text: (key: string) => string = key => TenantTransportsUtilities.getString(settings, key).trim();
        switch (kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                const addressingStyle: S3AddressingStyle | undefined = S3_ADDRESSING_STYLES
                    .find(style => style === settings['addressingStyle']);
                const s3: TenantS3TransportSettingsModel = {
                    endpoint: text('endpoint'),
                    bucket: text('bucket'),
                    region: text('region'),
                    accessKeyId: text('accessKeyId'),
                    // eslint-disable-next-line unicorn/no-null -- the api clears the folder of a bucket with null
                    prefix: text('prefix') === '' ? null : text('prefix'),
                    addressingStyle: addressingStyle ?? DEFAULT_ADDRESSING_STYLE
                };
                return s3;
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                const port: unknown = settings['port'];
                const sftp: TenantSftpTransportSettingsModel = {
                    host: text('host'),
                    // eslint-disable-next-line unicorn/no-null -- the api clears the port of an SFTP server with null
                    port: typeof port === 'number' ? port : null,
                    username: text('username'),
                    hostKeyFingerprint: text('hostKeyFingerprint'),
                    path: text('path')
                };
                return sftp;
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV: {
                const webDav: TenantWebDavTransportSettingsModel = { connectionId: text('connectionId'), folder: text('folder') };
                return webDav;
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD: {
                const nextcloud: TenantNextcloudTransportSettingsModel = {
                    connectionId: text('connectionId'),
                    folder: text('folder'),
                    sharedWithUsers: TenantTransportsUtilities.getStrings(settings, 'sharedWithUsers'),
                    sharedWithGroups: TenantTransportsUtilities.getStrings(settings, 'sharedWithGroups')
                };
                return nextcloud;
            }
            default: {
                return undefined;
            }
        }
    }

    // the secret the user set, or undefined to keep the one the transport has: an empty field keeps it. A folder has
    // none of its own, and a kind the view doesn't know none it changes.
    private resolveSecret(kind: string, secret: Record<string, unknown>): Record<string, unknown> | undefined {
        switch (kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                const secretAccessKey: string = TenantTransportsUtilities.getString(secret, 'secretAccessKey');
                return secretAccessKey === '' ? undefined : { secretAccessKey };
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                return this.resolveSftpSecret(secret);
            }
            default: {
                return undefined;
            }
        }
    }

    // a password, or a private key with its passphrase if it has one
    private resolveSftpSecret(secret: Record<string, unknown>): TenantSftpTransportSecretModel | undefined {
        const password: string = TenantTransportsUtilities.getString(secret, 'password');
        const privateKey: string = TenantTransportsUtilities.getString(secret, 'privateKey');
        const passphrase: string = TenantTransportsUtilities.getString(secret, 'passphrase');
        switch (secret['login']) {
            case 'password': {
                return password === '' ? undefined : { password };
            }
            case 'privateKey': {
                if (privateKey === '') {
                    return undefined;
                }
                return passphrase === '' ? { privateKey } : { privateKey, passphrase };
            }
            default: {
                return undefined;
            }
        }
    }
}