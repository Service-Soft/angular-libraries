import { inject } from '@angular/core';
import { Property, StringOption } from '@service-soft/ngx-entity/entity';
import { CalendarConnectionLabels, WEB_DAV_CONFIG, WebDavConnectionsLabels } from '@service-soft/ngx-web-dav/api';
import { UserCalendarConnectionModel, WebDavConnectionKind, ZIBRI_WEB_DAV_CONNECTION_LIMITS } from 'zibri-contract';

/**
 * The connection of the current user to a calendar of their own, as its form shows it. Its server, url, username and
 * password are named by the texts of the connections of provideWebDavConfig, its calendar by those of the calendar
 * connection. The api never answers the password, so the form of a connection that exists starts without one and keeps
 * the stored one while it stays empty.
 */
export class CalendarConnection implements Pick<UserCalendarConnectionModel, 'id' | 'kind' | 'url' | 'username' | 'calendarPath'> {
    /**
     * The id the api gave the connection.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * What server the connection reaches, which nothing is chosen for: which is right isn't for the form to guess.
     */
    @Property.string({
        displayName: () => getConnectionLabels().kind,
        description: () => getConnectionLabels().kindHint,
        displayStyle: 'dropdown',
        restrictToOptions: true,
        // its labels are texts of the app, which a loader gets as it runs in the injection context of the form
        loadOptions: async () => await Promise.resolve(resolveKindOptions(getConnectionLabels())),
        defaultWidths: [12, 12, 12]
    })
    kind!: WebDavConnectionKind;

    /**
     * The url of the folder the path of the calendar is relative to, whose hint says where the one of a Nextcloud is.
     */
    @Property.string({
        displayName: () => getConnectionLabels().url,
        description: () => getConnectionLabels().urlHint,
        autocomplete: 'off',
        maxLength: ZIBRI_WEB_DAV_CONNECTION_LIMITS.URL_MAX_LENGTH,
        defaultWidths: [12, 12, 12]
    })
    url!: string;

    /**
     * The name of the user logging in.
     */
    @Property.string({
        displayName: () => getConnectionLabels().username,
        autocomplete: 'off',
        maxLength: ZIBRI_WEB_DAV_CONNECTION_LIMITS.USERNAME_MAX_LENGTH
    })
    username!: string;

    /**
     * The password of the user logging in, never answered by the api.
     */
    @Property.string({
        displayName: () => getConnectionLabels().password,
        description: () => getConnectionLabels().passwordHint,
        password: true,
        // pasted, like an app password, rather than made up and typed
        confirmation: false,
        passwordStrength: false,
        autocomplete: 'new-password',
        maxLength: ZIBRI_WEB_DAV_CONNECTION_LIMITS.PASSWORD_MAX_LENGTH
    })
    password?: string;

    /**
     * The path of the calendar below the url.
     */
    @Property.string({
        displayName: () => getLabels().calendarPath,
        description: () => getLabels().calendarPathHint,
        autocomplete: 'off',
        maxLength: ZIBRI_WEB_DAV_CONNECTION_LIMITS.CALENDAR_PATH_MAX_LENGTH,
        defaultWidths: [12, 12, 12]
    })
    calendarPath!: string;
}

/**
 * Gets the texts of the connections, in the injection context of the form that shows one.
 * @returns The texts of provideWebDavConfig.
 */
function getConnectionLabels(): WebDavConnectionsLabels {
    return inject(WEB_DAV_CONFIG).labels.connections;
}

/**
 * Gets the texts of the calendar connection, in the injection context of the form that shows it.
 * @returns The texts of provideWebDavConfig.
 */
function getLabels(): CalendarConnectionLabels {
    return inject(WEB_DAV_CONFIG).labels.calendarConnection;
}

/**
 * Resolves the servers to choose from.
 * @param labels - The texts of the connections.
 * @returns Each kind of server, by its label.
 */
function resolveKindOptions(labels: WebDavConnectionsLabels): StringOption[] {
    return Object.values(WebDavConnectionKind).map(kind => ({ label: labels.kinds[kind], value: kind }));
}