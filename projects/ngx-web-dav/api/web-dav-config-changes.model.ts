import { WebDavConfig } from './web-dav-config.model';
import { WebDavLabelsChanges } from './web-dav-labels-changes.model';

/**
 * The values to change in the config of the WebDAV connections and the file mirror. Everything is optional, including
 * every single label, but the requests need their urls once.
 */
export type WebDavConfigChanges = Partial<Omit<WebDavConfig, 'baseUrl' | 'fileMirrorBaseUrl' | 'calendarConnectionUrl' | 'labels'>> & {
    /**
     * The url of the WebDAV connection routes of your api, like 'https://api.example.com/web-dav-connections'.
     */
    baseUrl?: string,
    /**
     * The url of the file mirror routes of your api, like 'https://api.example.com/file-mirror'.
     */
    fileMirrorBaseUrl?: string,
    /**
     * The url of the routes of the calendar connection of the current user of your api, like
     * 'https://api.example.com/me/calendar-connection'.
     */
    calendarConnectionUrl?: string,
    /**
     * The labels to change, by the view that shows them.
     */
    labels?: WebDavLabelsChanges
};