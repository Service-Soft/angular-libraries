import { HttpBackend, provideHttpClient } from '@angular/common/http';
import { Provider } from '@angular/core';
import { showDialogErrorHandler } from '@service-soft/ngx-error-handling/error-dialog';
import { provideErrorHandler } from '@service-soft/ngx-error-handling/error-handler';
import { WebDavConfigChanges, provideWebDavConfig } from '@service-soft/ngx-web-dav/api';
import { applicationConfig } from '@storybook/angular';
import { NEVER } from 'rxjs';

import { FakeCalendarConnectionBackendOptions } from './fake-calendar-connection-backend-options.model';
import { FakeCalendarConnectionBackend } from './fake-calendar-connection-backend.model';
import { FakeFileMirrorBackendOptions } from './fake-file-mirror-backend-options.model';
import { FakeFileMirrorBackend } from './fake-file-mirror-backend.model';
import { FakeWebDavConnectionsBackendOptions } from './fake-web-dav-connections-backend-options.model';
import { FakeWebDavConnectionsBackend } from './fake-web-dav-connections-backend.model';
import { CALENDAR_CONNECTION_URL, FILE_MIRROR_BASE_URL, WEB_DAV_CONNECTIONS_BASE_URL } from './web-dav.fixtures';

/**
 * What a story of the WebDAV connections renders against: the options of its fake backend, and its config.
 */
export type WebDavStoryBackend = FakeWebDavConnectionsBackendOptions & {
    /**
     * The config of the story beside the url.
     */
    config?: WebDavConfigChanges,
    /**
     * Whether the backend never answers, so the story shows what loads.
     */
    loading?: boolean
};

/**
 * What a story of the file mirror renders against: the options of its fake backend, and its config.
 */
export type FileMirrorStoryBackend = FakeFileMirrorBackendOptions & {
    /**
     * The config of the story beside the url.
     */
    config?: WebDavConfigChanges,
    /**
     * Whether the backend never answers, so the story shows what loads.
     */
    loading?: boolean
};

/**
 * What a story of the calendar connection renders against: the options of its fake backend, and its config.
 */
export type CalendarConnectionStoryBackend = FakeCalendarConnectionBackendOptions & {
    /**
     * The config of the story beside the url.
     */
    config?: WebDavConfigChanges,
    /**
     * Whether the backend never answers, so the story shows what loads.
     */
    loading?: boolean
};
/**
 * Utilities for the stories of the WebDAV connections and the file mirror, which render them against a
 * FakeWebDavConnectionsBackend or a FakeFileMirrorBackend.
 */
export abstract class WebDavStoryUtilities {
    /**
     * Provides a backend answering like the WebDAV connection routes would, the config with its url, and the error dialog.
     * @param backend - The fake backend and the config of the story.
     * @returns The decorator of the story.
     */
    static provideBackend(backend: WebDavStoryBackend = {}): ReturnType<typeof applicationConfig> {
        const { config, loading, ...options } = backend;
        return applicationConfig({
            providers: [
                provideHttpClient(),
                loading === true ? this.provideSilentBackend() : new FakeWebDavConnectionsBackend(options).provide(),
                provideWebDavConfig({ baseUrl: options.baseUrl ?? WEB_DAV_CONNECTIONS_BASE_URL, ...config }),
                provideErrorHandler(showDialogErrorHandler())
            ]
        });
    }

    /**
     * Provides a backend answering like the routes of the calendar connection of the current user would, the config with
     * its url, and the error dialog.
     * @param backend - The fake backend and the config of the story.
     * @returns The decorator of the story.
     */
    static provideCalendarConnectionBackend(backend: CalendarConnectionStoryBackend = {}): ReturnType<typeof applicationConfig> {
        const { config, loading, ...options } = backend;
        return applicationConfig({
            providers: [
                provideHttpClient(),
                loading === true ? this.provideSilentBackend() : new FakeCalendarConnectionBackend(options).provide(),
                provideWebDavConfig({ calendarConnectionUrl: options.baseUrl ?? CALENDAR_CONNECTION_URL, ...config }),
                provideErrorHandler(showDialogErrorHandler())
            ]
        });
    }

    /**
     * Provides a backend answering like the file mirror routes would, the config with its url, and the error dialog.
     * @param backend - The fake backend and the config of the story.
     * @returns The decorator of the story.
     */
    static provideFileMirrorBackend(backend: FileMirrorStoryBackend = {}): ReturnType<typeof applicationConfig> {
        const { config, loading, ...options } = backend;
        return applicationConfig({
            providers: [
                provideHttpClient(),
                loading === true ? this.provideSilentBackend() : new FakeFileMirrorBackend(options).provide(),
                provideWebDavConfig({ fileMirrorBaseUrl: options.baseUrl ?? FILE_MIRROR_BASE_URL, ...config }),
                provideErrorHandler(showDialogErrorHandler())
            ]
        });
    }

    // a request that never ends, which HttpTestingUtilities has no answer for
    private static provideSilentBackend(): Provider {
        const backend: HttpBackend = { handle: () => NEVER };
        return { provide: HttpBackend, useValue: backend };
    }
}