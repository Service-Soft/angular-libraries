import { inject, InjectionToken, Provider } from '@angular/core';
import { MirroredFileConflict, WebDavConnectionKind } from 'zibri-contract';

import { CalendarConnectionService } from './calendar-connection.service';
import { FileMirrorService } from './file-mirror.service';
import { WebDavConfigChanges } from './web-dav-config-changes.model';
import { WebDavConfig } from './web-dav-config.model';
import { WebDavConnectionsService } from './web-dav-connections.service';
import { WebDavLabelsChanges } from './web-dav-labels-changes.model';
import { WebDavLabels } from './web-dav-labels.model';

/**
 * The texts of the views when nothing changes them, as $localize, which an app translates like its own.
 * @returns The default labels.
 */
function getDefaultWebDavLabels(): WebDavLabels {
    return {
        connections: {
            connections: $localize`:@@ngx-web-dav.api.connections.connections:WebDAV connections`,
            noConnections: $localize`:@@ngx-web-dav.api.connections.noConnections:There are no connections yet.`,
            name: $localize`:@@ngx-web-dav.api.connections.name:Name`,
            nameHint: $localize`:@@ngx-web-dav.api.connections.nameHint:What the connection is called, like Nextcloud`,
            kind: $localize`:@@ngx-web-dav.api.connections.kind:Server`,
            kindHint: $localize`:@@ngx-web-dav.api.connections.kindHint:A Nextcloud also finds files somebody moved, and shares folders by link`,
            kinds: {
                [WebDavConnectionKind.WEB_DAV]: $localize`:@@ngx-web-dav.api.connections.kinds.WEB_DAV:WebDAV server`,
                [WebDavConnectionKind.NEXTCLOUD]: $localize`:@@ngx-web-dav.api.connections.kinds.NEXTCLOUD:Nextcloud`
            },
            url: $localize`:@@ngx-web-dav.api.connections.url:URL of the folder`,
            urlHint: $localize`:@@ngx-web-dav.api.connections.urlHint:Every path is relative to it, like https://cloud.example.com/remote.php/dav/`,
            nextcloudUrlHint: $localize`:@@ngx-web-dav.api.connections.nextcloudUrlHint:Below /remote.php/dav/ of the Nextcloud, like https://cloud.example.com/remote.php/dav/files/ada/`,
            username: $localize`:@@ngx-web-dav.api.connections.username:Username`,
            password: $localize`:@@ngx-web-dav.api.connections.password:Password`,
            passwordHint: $localize`:@@ngx-web-dav.api.connections.passwordHint:Like an app password of Nextcloud. It is stored and never shown again.`,
            add: $localize`:@@ngx-web-dav.api.connections.add:Add a connection`,
            testing: $localize`:@@ngx-web-dav.api.connections.testing:Testing the connection…`,
            deleteQuestion: name => $localize`:@@ngx-web-dav.api.connections.deleteQuestion:Delete the connection ${name}:name:?`,
            deleteWarning: $localize`:@@ngx-web-dav.api.connections.deleteWarning:The connection and its password are deleted for good. What was written through it stays on the server, like the events in its calendars.`
        },
        calendarConnection: {
            calendar: $localize`:@@ngx-web-dav.api.calendarConnection.calendar:Your calendar`,
            description: $localize`:@@ngx-web-dav.api.calendarConnection.description:The calendar the app writes into for you, like your calendar in Nextcloud.`,
            noConnection: $localize`:@@ngx-web-dav.api.calendarConnection.noConnection:You haven't connected a calendar.`,
            loading: $localize`:@@ngx-web-dav.api.calendarConnection.loading:Loading`,
            loadingFailed: $localize`:@@ngx-web-dav.api.calendarConnection.loadingFailed:Your calendar connection couldn't be loaded.`,
            connect: $localize`:@@ngx-web-dav.api.calendarConnection.connect:Connect a calendar`,
            calendarPath: $localize`:@@ngx-web-dav.api.calendarConnection.calendarPath:Path of the calendar`,
            calendarPathHint: $localize`:@@ngx-web-dav.api.calendarConnection.calendarPathHint:Relative to the URL, like calendars/ada/personal in a Nextcloud`,
            test: $localize`:@@ngx-web-dav.api.calendarConnection.test:Test`,
            testing: $localize`:@@ngx-web-dav.api.calendarConnection.testing:Testing the connection…`,
            tested: $localize`:@@ngx-web-dav.api.calendarConnection.tested:The connection works.`,
            testFailed: $localize`:@@ngx-web-dav.api.calendarConnection.testFailed:The connection doesn't work`,
            change: $localize`:@@ngx-web-dav.api.calendarConnection.change:Change`,
            changeTitle: $localize`:@@ngx-web-dav.api.calendarConnection.changeTitle:Change the connection`,
            saved: $localize`:@@ngx-web-dav.api.calendarConnection.saved:The connection was saved.`,
            remove: $localize`:@@ngx-web-dav.api.calendarConnection.remove:Remove`,
            removeQuestion: $localize`:@@ngx-web-dav.api.calendarConnection.removeQuestion:Remove the connection to your calendar?`,
            removeWarning: $localize`:@@ngx-web-dav.api.calendarConnection.removeWarning:Nothing more is written into your calendar. What was written stays in it.`,
            cancel: $localize`:@@ngx-web-dav.api.calendarConnection.cancel:Cancel`,
            removed: $localize`:@@ngx-web-dav.api.calendarConnection.removed:The connection was removed.`,
            paused: since => $localize`:@@ngx-web-dav.api.calendarConnection.paused:Paused since ${since}:since:. Nothing is written into your calendar.`,
            pauseProblems: {
                credentials: $localize`:@@ngx-web-dav.api.calendarConnection.pauseProblems.credentials:The server refused the username or the password.`,
                forbidden: $localize`:@@ngx-web-dav.api.calendarConnection.pauseProblems.forbidden:The user may not read the calendar.`,
                folder: $localize`:@@ngx-web-dav.api.calendarConnection.pauseProblems.folder:The calendar wasn't found on the server.`,
                unreachable: $localize`:@@ngx-web-dav.api.calendarConnection.pauseProblems.unreachable:The server couldn't be reached.`,
                unknownHost: $localize`:@@ngx-web-dav.api.calendarConnection.pauseProblems.unknownHost:The host of the server couldn't be found.`
            },
            otherPauseProblem: $localize`:@@ngx-web-dav.api.calendarConnection.otherPauseProblem:The connection stopped working.`,
            resumeHint: $localize`:@@ngx-web-dav.api.calendarConnection.resumeHint:Test or change the connection to resume it.`
        },
        conflicts: {
            conflicts: $localize`:@@ngx-web-dav.api.conflicts.conflicts:Files in conflict`,
            loading: $localize`:@@ngx-web-dav.api.conflicts.loading:Loading`,
            loadingFailed: $localize`:@@ngx-web-dav.api.conflicts.loadingFailed:The conflicts couldn't be loaded.`,
            noConflicts: $localize`:@@ngx-web-dav.api.conflicts.noConflicts:No file is in conflict.`,
            pages: $localize`:@@ngx-web-dav.api.conflicts.pages:Pages of the conflicts`,
            path: $localize`:@@ngx-web-dav.api.conflicts.path:Mirrored to`,
            currentPath: $localize`:@@ngx-web-dav.api.conflicts.currentPath:Now at`,
            conflict: $localize`:@@ngx-web-dav.api.conflicts.conflict:Conflict`,
            conflictKinds: {
                [MirroredFileConflict.CHANGED]: $localize`:@@ngx-web-dav.api.conflicts.conflictKinds.CHANGED:Somebody changed the file in the folder since it was mirrored`,
                [MirroredFileConflict.MISSING]: $localize`:@@ngx-web-dav.api.conflicts.conflictKinds.MISSING:The file is no longer where it was mirrored to`
            },
            conflictAt: $localize`:@@ngx-web-dav.api.conflicts.conflictAt:Found`,
            source: $localize`:@@ngx-web-dav.api.conflicts.source:Source`,
            overwrite: $localize`:@@ngx-web-dav.api.conflicts.overwrite:Overwrite with our version`,
            stopMirroring: $localize`:@@ngx-web-dav.api.conflicts.stopMirroring:Stop mirroring`,
            cancel: $localize`:@@ngx-web-dav.api.conflicts.cancel:Cancel`,
            overwriteQuestion: path => $localize`:@@ngx-web-dav.api.conflicts.overwriteQuestion:Overwrite ${path}:path: with our version?`,
            overwriteWarning: $localize`:@@ngx-web-dav.api.conflicts.overwriteWarning:The last version mirrored replaces the file where it is now, or is put back where it was mirrored to when it is gone. What somebody changed in the file is replaced, and kept only where the server keeps older versions, like Nextcloud does.`,
            stopMirroringQuestion: path => $localize`:@@ngx-web-dav.api.conflicts.stopMirroringQuestion:Stop mirroring ${path}:path:?`,
            stopMirroringWarning: $localize`:@@ngx-web-dav.api.conflicts.stopMirroringWarning:The file stays in the folder as it is, and is no longer mirrored. A later version mirrored to its path is a new file, which is only written where nothing is.`,
            overwritten: path => $localize`:@@ngx-web-dav.api.conflicts.overwritten:${path}:path: was overwritten with our version.`,
            stoppedMirroring: path => $localize`:@@ngx-web-dav.api.conflicts.stoppedMirroring:${path}:path: is no longer mirrored.`
        },
        shareLink: {
            share: $localize`:@@ngx-web-dav.api.shareLink.share:Share by link`,
            sharing: $localize`:@@ngx-web-dav.api.shareLink.sharing:Creating the link…`,
            link: $localize`:@@ngx-web-dav.api.shareLink.link:Link`,
            expiresOn: day => $localize`:@@ngx-web-dav.api.shareLink.expiresOn:Expires at the end of ${day}:day:`,
            copy: $localize`:@@ngx-web-dav.api.shareLink.copy:Copy the link`,
            copied: $localize`:@@ngx-web-dav.api.shareLink.copied:The link was copied.`,
            copyFailed: $localize`:@@ngx-web-dav.api.shareLink.copyFailed:The link couldn't be copied. Select it and copy it yourself.`,
            revoke: $localize`:@@ngx-web-dav.api.shareLink.revoke:Revoke the link`,
            cancel: $localize`:@@ngx-web-dav.api.shareLink.cancel:Cancel`,
            revokeQuestion: $localize`:@@ngx-web-dav.api.shareLink.revokeQuestion:Revoke the link?`,
            revokeWarning: $localize`:@@ngx-web-dav.api.shareLink.revokeWarning:The link opens nothing from then on, for everyone who has it. Sharing again creates a new link.`,
            shared: $localize`:@@ngx-web-dav.api.shareLink.shared:Shared by the link below.`,
            revoked: $localize`:@@ngx-web-dav.api.shareLink.revoked:The link was revoked.`
        }
    };
}

/**
 * The values of the WebDAV connections when nothing changes them. Their texts are $localize, which an app translates
 * like its own, and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultWebDavConfig(): WebDavConfig {
    return {
        baseUrl: undefined,
        fileMirrorBaseUrl: undefined,
        calendarConnectionUrl: undefined,
        canManage: false,
        canManageFileMirror: false,
        conflictsPageSize: 20,
        sourceLabelLoaders: {},
        dateTimeFormat: { dateStyle: 'medium', timeStyle: 'short' },
        dateFormat: { dateStyle: 'medium' },
        headingLevel: 2,
        labels: getDefaultWebDavLabels()
    };
}

/**
 * Merges the labels to change into the ones of the parent, view by view.
 * @param parent - The labels of the parent injector.
 * @param changes - The labels to change.
 * @returns The merged labels.
 */
function mergeLabels(parent: WebDavLabels, changes: WebDavLabelsChanges | undefined): WebDavLabels {
    return {
        connections: { ...parent.connections, ...changes?.connections },
        calendarConnection: { ...parent.calendarConnection, ...changes?.calendarConnection },
        conflicts: { ...parent.conflicts, ...changes?.conflicts },
        shareLink: { ...parent.shareLink, ...changes?.shareLink }
    };
}

/**
 * Where the WebDAV connections are, and the values their views use, below this injector. Change them with
 * provideWebDavConfig.
 */
export const WEB_DAV_CONFIG: InjectionToken<WebDavConfig> = new InjectionToken<WebDavConfig>(
    'WEB_DAV_CONFIG',
    { providedIn: 'root', factory: () => getDefaultWebDavConfig() }
);

/**
 * Sets where the WebDAV connections are, `{ baseUrl }`, and changes the values their views use, like whether the user
 * may manage them or the labels to translate them. Provide it in the application config for the whole app, or in a
 * component or route for only that part of it. Values you leave out are taken from the parent injector, including
 * single labels. It provides the WebDavConnectionsService, the CalendarConnectionService and the FileMirrorService there
 * as well, which read it.
 * @param config - The values to change.
 * @returns The providers of WEB_DAV_CONFIG, the WebDavConnectionsService, the CalendarConnectionService and the
 * FileMirrorService.
 */
export function provideWebDavConfig(config: WebDavConfigChanges): Provider[] {
    return [
        {
            provide: WEB_DAV_CONFIG,
            useFactory: (): WebDavConfig => {
                const parent: WebDavConfig = inject(WEB_DAV_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultWebDavConfig();
                return {
                    ...parent,
                    ...config,
                    baseUrl: config.baseUrl ?? parent.baseUrl,
                    fileMirrorBaseUrl: config.fileMirrorBaseUrl ?? parent.fileMirrorBaseUrl,
                    calendarConnectionUrl: config.calendarConnectionUrl ?? parent.calendarConnectionUrl,
                    labels: mergeLabels(parent.labels, config.labels)
                };
            }
        },
        // the services of the root would only know the config of the root.
        WebDavConnectionsService,
        CalendarConnectionService,
        FileMirrorService
    ];
}