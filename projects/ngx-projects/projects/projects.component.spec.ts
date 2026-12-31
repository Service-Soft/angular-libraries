import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomTestingUtilities } from 'testing/dom';
import { FakeWebsocket } from 'testing/websocket';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ProjectModel } from 'zibri-contract';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { FAIR, IDS, PROJECTS, PROJECTS_BASE_URL, WEBSITE } from '../fixtures/projects.fixtures';
import { ProjectsComponent } from './projects.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-projects [parentId]="parentId()" [canWrite]="canWrite()" [canManage]="canManage()" />',
    imports: [ProjectsComponent]
})
class HostComponent {
    readonly parentId: WritableSignal<string | undefined> = signal(undefined);
    readonly canWrite: WritableSignal<boolean> = signal(true);
    readonly canManage: WritableSignal<boolean> = signal(true);
}

async function render(canWrite: boolean = true, canManage: boolean = true, parentId?: string): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.parentId.set(parentId);
    fixture.componentInstance.canWrite.set(canWrite);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement];
}

// the headings of the sections, marked with a #, and the cards, each with the projects of its rows after a ›, of the
// tab at the index, or of the whole view without tabs
function findOutline(root: HTMLElement, tab: number = 0): string[] {
    const panel: Element | undefined = [...root.querySelectorAll('[role="tabpanel"]')][tab] ?? root;
    return [...panel.querySelectorAll('section > div > ui-heading, ngx-project-card')].map(element => {
        const name: string = ProjectsTestingUtilities.getText(element.querySelector('ui-heading a') ?? element.querySelector('a'));
        if (element.tagName === 'UI-HEADING') {
            return `# ${name}`;
        }
        const rows: string[] = [...element.querySelectorAll('li > a')].map(row => ProjectsTestingUtilities.getText(row));
        return rows.length ? `${name} › ${rows.join(', ')}` : name;
    });
}

// the card of a project
function findCard(root: HTMLElement, name: string): HTMLElement {
    const card: HTMLElement | undefined = [...root.querySelectorAll<HTMLElement>('ngx-project-card')]
        .find(element => ProjectsTestingUtilities.getText(element.querySelector('ui-heading a')) === name);
    if (card == undefined) {
        throw new Error(`There is no card of ${name}.`);
    }
    return card;
}

// the dialog that is open, the form of ngx-entity the tree opens.
function findOpenDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
}

// waits for the form the tree opens, which loads its code and the projects it offers as parents first.
async function openForm(fixture: ComponentFixture<HostComponent>): Promise<HTMLDialogElement> {
    return await vi.waitFor(async () => {
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());
        const dialog: HTMLDialogElement | undefined = findOpenDialog();
        if (dialog?.querySelector('select[name="parentId"] option[value]') == undefined) {
            throw new Error('The form did not open.');
        }
        return dialog;
    });
}

describe('ProjectsComponent', () => {
    beforeEach(() => {
        // the privacy policy of the website is overdue, its texts are due next
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-26T12:00:00') });
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket()) });
    });

    // the dialogs are on the page, outside of the fixture
    afterEach(() => {
        vi.useRealTimers();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('shows the projects at the top without any below first, then a section of cards for each other one', async () => {
        const [, root] = await render();

        expect(findOutline(root)).toEqual(['Office', '# External', 'Customer GmbH › Website', '# Internal', 'Marketing › SEO blog']);
        expect(root.querySelector(`a[href="/projects/${IDS.website}"]`)?.textContent.trim()).toBe('Website');
        // the cards without a section heading are a level higher than the ones of a section
        expect(findCard(root, 'Office').querySelector('h3')).not.toBeNull();
        expect(findCard(root, 'Marketing').querySelector('h4')).not.toBeNull();
    });

    test('shows on a card what is open on its project and the ones below it, and who the project is shared with', async () => {
        const [, root] = await render();

        const customer: HTMLElement = findCard(root, 'Customer GmbH');
        expect(ProjectsTestingUtilities.getText(customer.querySelector('ui-card > p'))).toBe('4 open 1 overdue Next due 03/01/2027');
        expect(ProjectsTestingUtilities.getText(customer.querySelector('li'))).toBe('Website 1 overdue 4 open');
        // the description as plain text, cut off after two lines
        const marketing: HTMLElement = findCard(root, 'Marketing');
        expect(marketing.querySelector('p.line-clamp-2')?.textContent).toMatch(/^The campaigns of the agency and its blog: everything/);
        expect(ProjectsTestingUtilities.getText(marketing.querySelector('ui-card > p:not(.line-clamp-2)'))).toBe('3 open Next due 12/01/2026');
        expect(ProjectsTestingUtilities.getText(findCard(root, 'Office'))).toContain('0 open Nothing due');
        expect(ProjectsTestingUtilities.getText(root)).not.toContain('Shared with');
        expect(findCard(root, 'Marketing').querySelector('ui-badge')).toBeNull();
    });

    test('leaves out that nothing is due on a card whose open tasks with a due day are all overdue', async () => {
        vi.setSystemTime(new Date('2027-01-04T12:00:00'));
        const [, root] = await render();

        const marketing: HTMLElement = findCard(root, 'Marketing');
        expect(ProjectsTestingUtilities.getText(marketing.querySelector('ui-card > p:not(.line-clamp-2)'))).toBe('3 open 1 overdue');
    });

    test('keeps the cards whose project, or one below it, has a name containing the search, and every card of a matching section', async () => {
        const [fixture, root] = await render();

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="search"]'), 'seo');
        expect(findOutline(root)).toEqual(['# Internal', 'Marketing › SEO blog']);

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="search"]'), 'EXTERNAL');
        expect(findOutline(root)).toEqual(['# External', 'Customer GmbH › Website']);

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="search"]'), 'nothing');
        expect(findOutline(root)).toEqual([]);
        expect(ProjectsTestingUtilities.getText(root)).toContain('No project matches the search.');
    });

    test('shows the archived projects in their own tab', async () => {
        const [, root] = await render();

        expect(DomTestingUtilities.findButtons(root, 'Archived')).toHaveLength(1);
        // the trade fair is at the top of the archived ones, as the project above it isn't archived
        expect(findOutline(root, 1)).toEqual(['Trade fair 2025']);
        expect(findOutline(root, 0)).not.toContain('Trade fair 2025');
    });

    test('is the page of the projects directly below a project, which creates one below it', async () => {
        const [fixture, root] = await render(true, true, IDS.customer);

        expect(ProjectsTestingUtilities.getText(root.querySelector('h2'))).toBe('Sub-projects');
        expect(findOutline(root)).toEqual(['Website']);
        expect(findCard(root, 'Website').querySelector('h3')).not.toBeNull();
        expect(ProjectsTestingUtilities.getText(findCard(root, 'Website'))).toContain('Shared with 1');
        expect(root.querySelector('ui-tabs')).toBeNull();
        expect(root.querySelector('input[name="search"]')).toBeNull();

        DomTestingUtilities.findButton(root, 'Create a project').click();
        const dialog: HTMLDialogElement = await openForm(fixture);
        expect(dialog.querySelector<HTMLSelectElement>('select[name="parentId"]')?.selectedOptions[0]?.textContent.trim()).toBe('External › Customer GmbH');
    });

    test('says that a project has none below it, and creates none below an archived one', async () => {
        const [fixture, root] = await render(true, true, IDS.website);

        expect(findOutline(root)).toEqual([]);
        expect(ProjectsTestingUtilities.getText(root)).toContain('There is no sub-project yet.');
        expect(DomTestingUtilities.findButtons(root, 'Create a project')).toHaveLength(1);

        fixture.componentInstance.parentId.set(IDS.fair);
        await ProjectsTestingUtilities.render(fixture);
        expect(ProjectsTestingUtilities.getText(root)).toContain('There is no sub-project yet.');
        expect(DomTestingUtilities.findButtons(root, 'Create a project')).toHaveLength(0);
    });

    test('creates a project in a section with the card after its others', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'New project in Internal').click();
        const dialog: HTMLDialogElement = await openForm(fixture);

        expect(dialog.querySelector<HTMLSelectElement>('select[name="parentId"]')?.selectedOptions[0]?.textContent.trim()).toBe('Internal');
    });

    test('creates a project below the one whose menu says so, and lists it', async () => {
        const [fixture, root] = await render();
        // the menus in the order of the view: Office, External, Customer GmbH, Internal, Marketing
        DomTestingUtilities.findButtons(root, 'Add a project below')[4]?.click();
        const dialog: HTMLDialogElement = await openForm(fixture);

        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Create a project');
        expect(dialog.querySelector<HTMLSelectElement>('select[name="parentId"]')?.selectedOptions[0]?.textContent.trim()).toBe('Internal › Marketing');
        await ProjectsTestingUtilities.type(fixture, dialog.querySelector('input[name="name"]'), ' Newsletter ');
        DomTestingUtilities.findButton(dialog, 'Create a project').click();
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
            [`GET ${PROJECTS_BASE_URL}?includeArchived=true`]: ProjectsBackendUtilities.getPage([...PROJECTS, { ...newsletter, openTaskCount: 0, openTaskDueDays: [] }, FAIR])
        });

        expect(findOutline(root)).toEqual(['Office', '# External', 'Customer GmbH › Website', '# Internal', 'Marketing › Newsletter, SEO blog']);
        expect(root.querySelector('ngx-projects > div > p[role="status"]')?.textContent.trim()).toBe('The project Newsletter was created.');
    });

    test('opens the dialog that creates a project at the top with the button next to the heading', async () => {
        const [fixture, root] = await render();
        expect(findOpenDialog()).toBeUndefined();

        DomTestingUtilities.findButton(root, 'Create a project').click();
        const dialog: HTMLDialogElement = await openForm(fixture);

        expect(dialog.querySelector<HTMLSelectElement>('select[name="parentId"]')?.value).toBe('');
        // the projects that aren't archived, by their path, after the empty option of the top
        expect([...dialog.querySelectorAll('select[name="parentId"] option')].map(option => option.textContent.trim())).toEqual([
            '',
            'External',
            'External › Customer GmbH',
            'External › Customer GmbH › Website',
            'Internal',
            'Internal › Marketing',
            'Internal › Marketing › SEO blog',
            'Office'
        ]);
    });

    test('archives a project with its menu', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButtons(root, 'Archive')[0]?.click();
        await ProjectsTestingUtilities.render(fixture);

        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/${IDS.office}/archive` });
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

        // the active projects shown, and the archived one in its tab
        expect(root.querySelectorAll('button[aria-label^="Actions of"]')).toHaveLength(6);
        expect(DomTestingUtilities.findButtons(root, 'Create a project')).toHaveLength(1);
    });

    test('offers a user who may change no project neither the form nor the menus', async () => {
        const [, root] = await render(false, false);

        expect(findOutline(root)).toHaveLength(5);
        expect(root.querySelectorAll('button[aria-label^="Actions of"]')).toHaveLength(0);
        expect(DomTestingUtilities.findButtons(root, 'Create a project')).toHaveLength(0);
    });
});