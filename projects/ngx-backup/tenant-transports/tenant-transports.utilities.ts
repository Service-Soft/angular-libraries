import { WebDavConnectionKind, ZIBRI_BACKUP_TRANSPORT_KINDS } from 'zibri-contract';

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
}