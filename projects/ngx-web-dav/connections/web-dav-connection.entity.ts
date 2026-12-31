import { inject } from '@angular/core';
import { Property, StringOption } from '@service-soft/ngx-entity/entity';
import { WEB_DAV_CONFIG, WebDavConnectionsLabels } from '@service-soft/ngx-web-dav/api';
import { TenantWebDavConnectionModel, WebDavConnectionKind, ZIBRI_WEB_DAV_CONNECTION_LIMITS } from 'zibri-contract';

/**
 * A connection of the tenant to a folder of a WebDAV server, as the table of the connections and its dialogs show it.
 * Its texts are the ones of provideWebDavConfig. The api never answers the password, so the form of a connection that
 * exists starts without one and keeps the stored one while it stays empty.
 */
export class WebDavConnection implements Pick<TenantWebDavConnectionModel, 'id' | 'name' | 'kind' | 'url' | 'username'> {
    /**
     * The id the api gave the connection.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * What the tenant calls the connection, like 'Nextcloud'.
     */
    @Property.string({
        displayName: () => getLabels().name,
        description: () => getLabels().nameHint,
        autocomplete: 'off',
        maxLength: ZIBRI_WEB_DAV_CONNECTION_LIMITS.NAME_MAX_LENGTH
    })
    name!: string;

    /**
     * The name of the user logging in.
     */
    @Property.string({
        displayName: () => getLabels().username,
        autocomplete: 'off',
        maxLength: ZIBRI_WEB_DAV_CONNECTION_LIMITS.USERNAME_MAX_LENGTH
    })
    username!: string;

    /**
     * What server the connection reaches, which nothing is chosen for: which is right isn't for the form to guess.
     */
    @Property.string({
        displayName: () => getLabels().kind,
        description: () => getLabels().kindHint,
        displayStyle: 'dropdown',
        restrictToOptions: true,
        // its labels are texts of the app, which a loader gets as it runs in the injection context of the form
        loadOptions: async () => await Promise.resolve(resolveKindOptions(getLabels())),
        defaultWidths: [12, 12, 12]
    })
    kind!: WebDavConnectionKind;

    /**
     * The url of the folder every path is relative to, whose hint says where the one of a Nextcloud is.
     */
    @Property.string({
        displayName: () => getLabels().url,
        description: connection => connection.kind === WebDavConnectionKind.NEXTCLOUD ? getLabels().nextcloudUrlHint : getLabels().urlHint,
        autocomplete: 'off',
        maxLength: ZIBRI_WEB_DAV_CONNECTION_LIMITS.URL_MAX_LENGTH,
        defaultWidths: [12, 12, 12]
    })
    url!: string;

    /**
     * The password of the user logging in, never answered by the api.
     */
    @Property.string({
        displayName: () => getLabels().password,
        description: () => getLabels().passwordHint,
        password: true,
        // pasted, like an app password, rather than made up and typed
        confirmation: false,
        passwordStrength: false,
        autocomplete: 'new-password',
        maxLength: ZIBRI_WEB_DAV_CONNECTION_LIMITS.PASSWORD_MAX_LENGTH
    })
    password?: string;
}

/**
 * Gets the texts of the connections, in the injection context of the form or table that shows one.
 * @returns The texts of provideWebDavConfig.
 */
function getLabels(): WebDavConnectionsLabels {
    return inject(WEB_DAV_CONFIG).labels.connections;
}

/**
 * Resolves the servers to choose from.
 * @param labels - The texts of the connections.
 * @returns Each kind of server, by its label.
 */
function resolveKindOptions(labels: WebDavConnectionsLabels): StringOption[] {
    return Object.values(WebDavConnectionKind).map(kind => ({ label: labels.kinds[kind], value: kind }));
}