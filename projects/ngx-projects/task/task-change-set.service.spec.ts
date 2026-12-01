import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideProjectsConfig } from '@service-soft/ngx-projects/api';
import { describe, expect, test } from 'vitest';
import { ChangeSet } from 'zibri-contract';

import { IDS, PROJECTS_BASE_URL, TEXTS_DETAILS, USERS } from '../fixtures/projects.fixtures';
import { TaskChangeSetService } from './task-change-set.service';

function setup(...providers: Provider[]): TaskChangeSetService {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideProjectsConfig({ baseUrl: PROJECTS_BASE_URL }), ...providers, TaskChangeSetService]
    });
    return TestBed.inject(TaskChangeSetService);
}

function getChangeSet(): ChangeSet {
    const changeSet: ChangeSet | undefined = TEXTS_DETAILS.changeSets?.[0];
    if (changeSet == undefined) {
        throw new Error('The texts of the fixtures have no change set.');
    }
    return changeSet;
}

describe('TaskChangeSetService', () => {
    test('names who made a change set by the users of the project, once they are set', async () => {
        const service: TaskChangeSetService = setup();
        let name: string | undefined;

        // the history asks before the users of the project loaded
        const resolving: Promise<void> = (async () => {
            name = await service.resolveCreatedByName(getChangeSet());
        })();
        await Promise.resolve();
        expect(name).toBeUndefined();

        service.setUsers(USERS);
        await expect(service.resolveCreatedByName(getChangeSet())).resolves.toBe('Jane Doe');
        await resolving;
        expect(name).toBe('Jane Doe');
    });

    test('names a user who doesn\'t see the project anymore by the id, and the system without waiting for the users', async () => {
        const service: TaskChangeSetService = setup();

        // eslint-disable-next-line unicorn/no-null -- what the api answers for a change set the system made
        await expect(service.resolveCreatedByName({ ...getChangeSet(), createdBy: null })).resolves.toBe('System');
        await expect(service.resolveCreatedByName({ ...getChangeSet(), createdBy: undefined })).resolves.toBe('System');

        service.setUsers(USERS.filter(user => user.id !== IDS.jane));
        await expect(service.resolveCreatedByName(getChangeSet())).resolves.toBe(IDS.jane);
    });

    test('keeps the users set first', async () => {
        const service: TaskChangeSetService = setup();

        service.setUsers(USERS);
        service.setUsers([]);

        await expect(service.resolveCreatedByName(getChangeSet())).resolves.toBe('Jane Doe');
    });

    test('names the system by the label of the config', async () => {
        const service: TaskChangeSetService = setup(provideProjectsConfig({ labels: { task: { system: 'Automation' } } }));

        await expect(service.resolveCreatedByName({ ...getChangeSet(), createdBy: undefined })).resolves.toBe('Automation');
    });
});