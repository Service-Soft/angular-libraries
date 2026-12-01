import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { ProjectsConfigChanges, provideProjectsConfig } from '@service-soft/ngx-projects/api';
import { provideWebDavConfig } from '@service-soft/ngx-web-dav/api';
import { provideWebsocketConfig } from '@service-soft/ngx-websocket/websocket';
import { applicationConfig } from '@storybook/angular';
import { FakeAnswer } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { ProjectBoardMessageModel, ProjectCallerAccessModel, TenantWebDavConnectionModel } from 'zibri-contract';

import { WEB_DAV_CONNECTIONS_BASE_URL } from '../../ngx-web-dav/fixtures/web-dav.fixtures';
import { ProjectsBackendUtilities } from './projects-backend.utilities';
import { PROJECTS_BASE_URL } from './projects.fixtures';

/**
 * What a story of the projects renders against.
 */
export type ProjectsStoryBackend = {
    /**
     * What else to answer, or to answer differently, like `{ 'GET /api/projects': … }`.
     */
    answers?: Record<string, FakeAnswer>,
    /**
     * The config of the story beside the url.
     */
    config?: ProjectsConfigChanges,
    /**
     * What the user may do on the website, a member who writes every project by default. A user without full access,
     * like a guest, gets the users without their emails.
     */
    access?: ProjectCallerAccessModel,
    /**
     * The changes the board gets live once it subscribed, like those of another user.
     */
    changes?: ProjectBoardMessageModel[],
    /**
     * The WebDAV connections of the tenant, which the routes of ngx-web-dav answer, for an app writing the due dates
     * into calendars. Undefined for an app without those routes.
     */
    webDavConnections?: TenantWebDavConnectionModel[]
};

/**
 * Utilities for the stories of the views of the projects, which render them against the answers of the fixtures and a
 * fake websocket.
 */
export abstract class ProjectsStoryUtilities {
    /**
     * Provides a backend answering like the projects routes and their websocket would.
     * @param backend - The answers, config, access, live changes and WebDAV connections of the story.
     * @returns The decorator of the story.
     */
    static provideBackend(backend: ProjectsStoryBackend = {}): ReturnType<typeof applicationConfig> {
        const connections: TenantWebDavConnectionModel[] | undefined = backend.webDavConnections;
        const answers: Record<string, FakeAnswer> = {
            ...ProjectsBackendUtilities.getAnswers(backend.access),
            ...connections == undefined ? {} : { [`GET ${WEB_DAV_CONNECTIONS_BASE_URL}`]: { status: 200, body: connections } },
            ...backend.answers
        };
        const websocket: FakeWebsocket = ProjectsBackendUtilities.createWebsocket(backend.changes);
        return applicationConfig({
            providers: [
                provideHttpClient(),
                provideRouter([]),
                ProjectsBackendUtilities.provideAnswers(answers),
                provideWebsocketConfig({ url: '/', createClient: websocket.createClient }),
                provideProjectsConfig({ baseUrl: PROJECTS_BASE_URL, ...backend.config }),
                ...connections == undefined ? [] : [provideWebDavConfig({ baseUrl: WEB_DAV_CONNECTIONS_BASE_URL })]
            ]
        });
    }
}
