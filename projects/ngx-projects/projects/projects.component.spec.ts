import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FakeWebsocket } from 'testing/websocket';
import { beforeEach, describe, expect, test } from 'vitest';
import { ProjectModel } from 'zibri-contract';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { IDS, PROJECTS, PROJECTS_BASE_URL, WEBSITE } from '../fixtures/projects.fixtures';
import { ProjectsComponent } from './projects.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-projects [canWrite]="canWrite()" [canManage]="canManage()" />',
    imports: [ProjectsComponent]
})
class HostComponent {
    readonly canWrite: WritableSignal<boolean> = signal(true);
    readonly canManage: WritableSignal<boolean> = signal(true);
}

async function render(canWrite: boolean = true, canManage: boolean = true): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.canWrite.set(canWrite);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement];
}

// each project with the ones below it, indented by their depth
function findTree(root: HTMLElement): string[] {
    const read: (list: Element | null, depth: number) => string[] = (list, depth) => [...list?.querySelectorAll(':scope > li') ?? []]
        .flatMap(item => [
            `${'  '.repeat(depth)}${ProjectsTestingUtilities.getText(item.querySelector(':scope > div > a'))}${item.querySelector(':scope > div > ui-badge') == undefined ? '' : ' (archived)'}`,
            ...read(item.querySelector(':scope > ul'), depth + 1)
        ]);
    return read(root.querySelector('nav > ul'), 0);
}

describe('ProjectsComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket()) });
    });

    test('shows the projects as a tree, each linking to its board', async () => {
        const [, root] = await render();

        expect(findTree(root)).toEqual(['External', '  Customer GmbH', '    Website', 'Internal', '  Marketing', '    SEO blog']);
        expect(root.querySelector(`a[href="/projects/${IDS.website}"]`)?.textContent.trim()).toBe('Website');
    });

    test('keeps the projects whose name contains the search with the ones above them', async () => {
        const [fixture, root] = await render();

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="search"]'), 'seo');
        expect(findTree(root)).toEqual(['Internal', '  Marketing', '    SEO blog']);

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="search"]'), 'nothing');
        expect(findTree(root)).toEqual([]);
        expect(ProjectsTestingUtilities.getText(root)).toContain('No project matches the search.');
    });

    test('shows the archived projects on request', async () => {
        const [fixture, root] = await render();

        root.querySelector<HTMLInputElement>('input[name="includeArchived"]')?.click();
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());

        expect(findTree(root)).toContain('  Trade fair 2025 (archived)');
    });

    test('creates a project below the one whose menu says so, and lists it', async () => {
        const [fixture, root] = await render();
        // the menus in the order of the tree, the fifth of Marketing
        ProjectsTestingUtilities.findButtons(root, 'Add a project below')[4]?.click();
        await ProjectsTestingUtilities.render(fixture);

        expect(document.activeElement).toBe(root.querySelector('input[name="name"]'));
        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="name"]'), ' Newsletter ');
        ProjectsTestingUtilities.findButton(root, 'Create a project').click();
        await ProjectsTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: PROJECTS_BASE_URL });
        expect(request.request.body).toEqual({ name: 'Newsletter', parentId: IDS.marketing });
        const newsletter: ProjectModel = {
            ...WEBSITE,
            id: 'b2000000-0000-4000-8000-000000000009',
            name: 'Newsletter',
            description: undefined,
            parentId: IDS.marketing,
            holidayCalendarId: undefined
        };
        request.flush(newsletter);
        await ProjectsTestingUtilities.settle(fixture, {
            ...ProjectsBackendUtilities.getAnswers(),
            [`GET ${PROJECTS_BASE_URL}`]: ProjectsBackendUtilities.getPage([...PROJECTS, newsletter])
        });

        expect(findTree(root)).toEqual(['External', '  Customer GmbH', '    Website', 'Internal', '  Marketing', '    Newsletter', '    SEO blog']);
        expect(root.querySelector('ngx-projects > div > p[role="status"]')?.textContent.trim()).toBe('The project Newsletter was created.');
    });

    test('archives a project with its menu', async () => {
        const [fixture, root] = await render();

        ProjectsTestingUtilities.findButtons(root, 'Archive')[0]?.click();
        await ProjectsTestingUtilities.render(fixture);

        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/${IDS.external}/archive` });
    });

    test('takes what the user may do from the config for inputs set to undefined, as a router binding its data to them does', async () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket(), { canWrite: true, canManage: true }) });
        const fixture: ComponentFixture<ProjectsComponent> = TestBed.createComponent(ProjectsComponent);
        fixture.componentRef.setInput('canWrite', undefined);
        fixture.componentRef.setInput('canManage', undefined);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        document.body.append(root);
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());

        expect(root.querySelectorAll('button[aria-label^="Actions of"]')).toHaveLength(6);
        expect(ProjectsTestingUtilities.findButtons(root, 'Create a project')).toHaveLength(1);
    });

    test('offers a user who may change no project neither the form nor the menus', async () => {
        const [, root] = await render(false, false);

        expect(findTree(root)).toHaveLength(6);
        expect(root.querySelectorAll('button[aria-label^="Actions of"]')).toHaveLength(0);
        expect(ProjectsTestingUtilities.findButtons(root, 'Create a project')).toHaveLength(0);
    });
});