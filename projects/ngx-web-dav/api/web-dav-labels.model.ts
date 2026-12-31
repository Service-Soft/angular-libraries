import { CalendarConnectionLabels } from './calendar-connection-labels.model';
import { FileMirrorConflictsLabels } from './file-mirror-conflicts-labels.model';
import { FileMirrorShareLinkLabels } from './file-mirror-share-link-labels.model';
import { WebDavConnectionsLabels } from './web-dav-connections-labels.model';

/**
 * The texts of the views of the WebDAV connections and the file mirror, to translate them, by the view that shows
 * them.
 */
export type WebDavLabels = {
    /**
     * The texts of the connections of the tenant.
     */
    connections: WebDavConnectionsLabels,
    /**
     * The texts of the calendar connection of the current user.
     */
    calendarConnection: CalendarConnectionLabels,
    /**
     * The texts of the mirrored files in conflict.
     */
    conflicts: FileMirrorConflictsLabels,
    /**
     * The texts of the share link of a file or a folder.
     */
    shareLink: FileMirrorShareLinkLabels
};