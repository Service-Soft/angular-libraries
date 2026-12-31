import { HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FakeAnswer } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { describe, expect, test, vi } from 'vitest';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { LISTED_WEBSITE, PROJECTS, PROJECTS_BASE_URL } from '../fixtures/projects.fixtures';
import { singleProjectGuard } from './single-project.guard';

@Component({ selector: 'ngx-page', template: '' })
class PageComponent {}

// opens the projects of a user who creates projects or not, while the api answers the projects it sees
async function open(canWrite: boolean, answer: FakeAnswer): Promise<string> {
    TestBed.configureTestingModule({
        providers: [
            ...ProjectsTestingUtilities.getProviders(new FakeWebsocket()),
            provideRouter([
                { path: 'projects', canActivate: [singleProjectGuard(() => canWrite)], component: PageComponent },
                { path: 'projects/:projectId', component: PageComponent }
            ])
        ]
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create();
    const navigation: Promise<unknown> = harness.navigateByUrl('/projects');
    const controller: HttpTestingController = TestBed.inject(HttpTestingController);
    if (!canWrite) {
        await vi.waitFor(() => ProjectsBackendUtilities.flushAll(controller, { [`GET ${PROJECTS_BASE_URL}`]: answer }).length || Promise.reject(new Error('No request.')));
    }
    await navigation;
    controller.verify();
    return TestBed.inject(Router).url;
}

describe('singleProjectGuard', () => {
    test('opens the board of the only project of a user who can\'t create projects', async () => {
        expect(await open(false, ProjectsBackendUtilities.getPage([LISTED_WEBSITE]))).toBe(`/projects/${LISTED_WEBSITE.id}`);
    });

    test('opens the projects of a user who sees several', async () => {
        expect(await open(false, ProjectsBackendUtilities.getPage(PROJECTS))).toBe('/projects');
    });

    test('opens the projects of a user who sees none, or whose projects couldn\'t be loaded', async () => {
        expect(await open(false, ProjectsBackendUtilities.getPage([]))).toBe('/projects');
        TestBed.resetTestingModule();
        expect(await open(false, { status: 503 })).toBe('/projects');
    });

    test('opens the projects of a user who creates them, without asking the api', async () => {
        expect(await open(true, ProjectsBackendUtilities.getPage([LISTED_WEBSITE]))).toBe('/projects');
    });
});