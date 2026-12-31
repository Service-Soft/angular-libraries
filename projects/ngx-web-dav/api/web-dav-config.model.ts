import { HeadingLevel } from '@service-soft/ui/heading';

import { FileMirrorSourceLabelLoader } from './file-mirror-source-label-loader.type';
import { WebDavLabels } from './web-dav-labels.model';

/**
 * Where the WebDAV connections and the file mirror are, and the values their views use.
 */
export type WebDavConfig = {
    /**
     * The url of the WebDAV connection routes of your api, like 'https://api.example.com/web-dav-connections'.
     * Undefined until provideWebDavConfig sets it, which every request needs.
     */
    baseUrl: string | undefined,
    /**
     * The url of the file mirror routes of your api, like 'https://api.example.com/file-mirror'. Undefined until
     * provideWebDavConfig sets it, which every request of the conflicts and the share links needs.
     */
    fileMirrorBaseUrl: string | undefined,
    /**
     * The url of the routes of the calendar connection of the current user of your api, like
     * 'https://api.example.com/me/calendar-connection'. Undefined until provideWebDavConfig sets it, which every request
     * of the calendar connection needs.
     */
    calendarConnectionUrl: string | undefined,
    /**
     * Whether the user may add, change and delete connections, like with `web-dav-connections.manage`, which the
     * connections show their forms by while their `canManage` isn't set. False by default.
     */
    canManage: boolean,
    /**
     * Whether the user may resolve the conflicts of the file mirror, like with `file-mirror.manage`, which the
     * conflicts show their buttons by while their `canManage` isn't set. False by default.
     */
    canManageFileMirror: boolean,
    /**
     * How many conflicts a page shows. 20 by default.
     */
    conflictsPageSize: number,
    /**
     * Load what a file in conflict is of, by the `sourceType` of the file, like `invoice`. A file of a type without one
     * shows its type and the id of its source. None by default.
     */
    sourceLabelLoaders: Record<string, FileMirrorSourceLabelLoader>,
    /**
     * How moments show, like when a conflict was found, as the options of Intl.DateTimeFormat in the LOCALE_ID of the
     * app. A medium date and a short time by default.
     */
    dateTimeFormat: Intl.DateTimeFormatOptions,
    /**
     * How days show, like the day a share link expires on, as the options of Intl.DateTimeFormat in the LOCALE_ID of
     * the app. A medium date by default.
     */
    dateFormat: Intl.DateTimeFormatOptions,
    /**
     * The level of the headings of the views. Their sections are headed one level below.
     */
    headingLevel: HeadingLevel,
    /**
     * The texts of the views.
     */
    labels: WebDavLabels
};