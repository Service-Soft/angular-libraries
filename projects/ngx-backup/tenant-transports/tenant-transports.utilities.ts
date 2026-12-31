import { inject } from '@angular/core';
import { BACKUP_CONFIG, TenantTransportsLabels } from '@service-soft/ngx-backup/api';
import { TenantWebDavConnectionModel, WebDavConnectionKind, ZIBRI_BACKUP_TRANSPORT_KINDS } from 'zibri-contract';

// the kinds whose fields the view knows, and the server each reaches its folder through, if any. A kind of the app
// beyond them shows its settings as they are, and only its name changes here.
const KNOWN_KINDS: Record<string, WebDavConnectionKind | undefined> = {
    [ZIBRI_BACKUP_TRANSPORT_KINDS.S3]: undefined,
    [ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP]: undefined,
    [ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV]: WebDavConnectionKind.WEB_DAV,
    [ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD]: WebDavConnectionKind.NEXTCLOUD
};

/**
 * The kinds and the settings of the transports, as the view of the storage of the tenant shows them.
 */
export abstract class TenantTransportsUtilities {
    /**
     * Gets the texts of the storage of the tenant, in the injection context of a form or a table.
     * @returns The labels of provideBackupConfig.
     */
    static getLabels(): TenantTransportsLabels {
        return inject(BACKUP_CONFIG).labels.tenantTransports;
    }

    /**
     * Whether the view knows the fields of a kind.
     * @param kind - The name of the kind.
     * @returns Whether it is one of the kinds the view knows.
     */
    static isKnownKind(kind: string): boolean {
        return kind in KNOWN_KINDS;
    }

    /**
     * Finds the server a kind reaches its folder through.
     * @param kind - The name of the kind.
     * @returns The kind of WebDAV connection, or undefined for a kind that reaches its storage without one.
     */
    static findConnectionKind(kind: string): WebDavConnectionKind | undefined {
        return KNOWN_KINDS[kind];
    }

    /**
     * Gets a setting that is text.
     * @param settings - The settings of a transport.
     * @param key - The name of the setting.
     * @returns The setting, or an empty string when it isn't text.
     */
    static getString(settings: Record<string, unknown>, key: string): string {
        const value: unknown = settings[key];
        return typeof value === 'string' ? value : '';
    }

    /**
     * Gets a setting that is a list of texts.
     * @param settings - The settings of a transport.
     * @param key - The name of the setting.
     * @returns The texts of the setting, none when it isn't a list.
     */
    static getStrings(settings: Record<string, unknown>, key: string): string[] {
        const value: unknown = settings[key];
        return Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
    }

    /**
     * Resolves where a transport keeps the backups, in one line: the host, the bucket and its folder of a bucket, the
     * login, the host, the port and the folder of an SFTP server, the connection and the folder of a WebDAV server or a
     * Nextcloud, and the settings of another kind as they are.
     * @param kind - The name of the kind of the transport.
     * @param settings - Its settings.
     * @param connections - The WebDAV connections of the tenant: one that isn't among them shows by its id.
     * @returns Where it keeps the backups.
     */
    static resolveLocation(kind: string, settings: Record<string, unknown>, connections: TenantWebDavConnectionModel[]): string {
        switch (kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                const endpoint: string = this.getString(settings, 'endpoint');
                const host: string = URL.canParse(endpoint) ? new URL(endpoint).host : endpoint;
                return [host, this.getString(settings, 'bucket'), this.getString(settings, 'prefix')].filter(part => part !== '').join('/');
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                const port: unknown = settings['port'];
                const path: string = this.getString(settings, 'path');
                const server: string = `${this.getString(settings, 'username')}@${this.getString(settings, 'host')}`;
                const portPart: string = typeof port === 'number' ? `:${port}` : '';
                return `${server}${portPart}${path.startsWith('/') ? '' : '/'}${path}`;
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV:
            case ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD: {
                const connectionId: string = this.getString(settings, 'connectionId');
                const connection: TenantWebDavConnectionModel | undefined = connections.find(candidate => candidate.id === connectionId);
                const folder: string = this.getString(settings, 'folder');
                return [connection?.name ?? connectionId, folder].filter(part => part !== '').join(' › ');
            }
            default: {
                return Object.values(settings).map(value => typeof value === 'string' ? value : JSON.stringify(value))
                    .join(', ');
            }
        }
    }
}