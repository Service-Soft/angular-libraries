import { HttpBackend, provideHttpClient } from '@angular/common/http';
import { Provider } from '@angular/core';
import { BackupConfigChanges, provideBackupConfig } from '@service-soft/ngx-backup/api';
import { showDialogErrorHandler } from '@service-soft/ngx-error-handling/error-dialog';
import { provideErrorHandler } from '@service-soft/ngx-error-handling/error-handler';
import { provideWebDavConfig } from '@service-soft/ngx-web-dav/api';
import { applicationConfig } from '@storybook/angular';
import { NEVER } from 'rxjs';
import { HttpTestingUtilities } from 'testing/http';

import { FakeWebDavConnectionsBackend } from '../../ngx-web-dav/fixtures/fake-web-dav-connections-backend.model';
import { WEB_DAV_CONNECTIONS_BASE_URL } from '../../ngx-web-dav/fixtures/web-dav.fixtures';
import { BACKUP_TRANSPORTS_BASE_URL } from './backup.fixtures';
import { FakeBackupTransportsBackendOptions } from './fake-backup-transports-backend-options.model';
import { FakeBackupTransportsBackend } from './fake-backup-transports-backend.model';

/**
 * What a story of the backup transports renders against: the options of its fake backend, and its config.
 */
export type BackupStoryBackend = FakeBackupTransportsBackendOptions & {
    /**
     * The config of the story beside the url.
     */
    config?: BackupConfigChanges,
    /**
     * Whether the backend never answers, so the story shows what loads.
     */
    loading?: boolean
};

/**
 * Utilities for the stories of the backup transports, which render them against a FakeBackupTransportsBackend and the
 * WebDAV connections of the fixtures of ngx-web-dav.
 */
export abstract class BackupStoryUtilities {
    /**
     * Provides a backend answering like the backup transport routes and the WebDAV connection routes would, and the
     * configs with their urls, and the error dialog.
     * @param backend - The fake backend and the config of the story.
     * @returns The decorator of the story.
     */
    static provideBackend(backend: BackupStoryBackend = {}): ReturnType<typeof applicationConfig> {
        const { config, loading, ...options } = backend;
        const transports: FakeBackupTransportsBackend = new FakeBackupTransportsBackend(options);
        const webDav: FakeWebDavConnectionsBackend = new FakeWebDavConnectionsBackend();
        return applicationConfig({
            providers: [
                provideHttpClient(),
                loading === true
                    ? this.provideSilentBackend()
                    : HttpTestingUtilities.provideBackend(request => transports.findAnswer(request) ?? webDav.findAnswer(request)),
                provideBackupConfig({ baseUrl: options.baseUrl ?? BACKUP_TRANSPORTS_BASE_URL, ...config }),
                provideWebDavConfig({ baseUrl: WEB_DAV_CONNECTIONS_BASE_URL }),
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