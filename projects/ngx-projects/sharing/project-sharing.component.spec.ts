import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { HttpTestingUtilities } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorResponseBody, ProjectShareModel, ProjectUserModel } from 'zibri-contract';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { GRACE_SHARE, IDS, PROJECTS_BASE_URL } from '../fixtures/projects.fixtures';
import { ProjectSharingComponent } from './project-sharing.component';

const PETER: ProjectUserModel = { id: 'a1000000-0000-4000-8000-000000000004', name: 'Peter Brown', email: 'peter@customer.example' };

@Component({
    selector: 'ngx-host',
    template: '<ngx-project-sharing [projectId]="projectId" [members]="members()" />',
    imports: [ProjectSharingComponent]
})
class HostComponent {
    readonly projectId: string = IDS.website;
    readonly members: WritableSignal<ProjectUserModel[]> = signal([]);
}

async function render(members: ProjectUserModel[] = []): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.members.set(members);
    document.body.append(fixture.nativeElement as HTMLElement);
    await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getStatus(root: HTMLElement): string {
    return root.querySelector('ngx-project-sharing > div > p[role="status"]')?.textContent.trim() ?? '';
}

// the role a dialog of the sharing shares in, once its roles loaded.
function getRole(dialog: HTMLDialogElement | undefined): string {
    return ProjectsTestingUtilities.getText(dialog?.querySelector('[data-entity-form-key="role"] [role="combobox"]'));
}

// opens a dialog of the sharing by its button, and waits for its form, which loads its code and the roles first.
async function openDialog(fixture: ComponentFixture<HostComponent>, root: HTMLElement, button: string): Promise<HTMLDialogElement> {
    DomTestingUtilities.findButton(root, button).click();
    return await vi.waitFor(async () => {
        await ProjectsTestingUtilities.render(fixture);
        const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (dialog == undefined || getRole(dialog) !== 'Viewer') {
            throw new Error('The dialog did not open.');
        }
        return dialog;
    });
}

describe('ProjectSharingComponent', () => {
    // the errors the ErrorHandler of the app got.
    let errors: unknown[];

    beforeEach(() => {
        errors = [];
        TestBed.configureTestingModule({
            providers: [...ProjectsTestingUtilities.getProviders(new FakeWebsocket()), ErrorHandlerTestingUtilities.provideErrorList(errors)]
        });
    });

    // the dialogs are on the page, outside of the fixture
    afterEach(() => {
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('lists the shares by name, with the email the api gives and the role', async () => {
        const [, root] = await render();
        const share: Element | null = root.querySelector('ui-list-item');

        expect(ProjectsTestingUtilities.getText(share?.querySelector('div'))).toBe('Grace Miller grace@customer.example');
        expect(share?.querySelector('[role="combobox"]')?.textContent).toContain('Commenter');
        expect(DomTestingUtilities.findButton(root, 'End the share with Grace Miller')).toBeDefined();
    });

    test('shares by email only for members set to undefined, as a router binding its data to the inputs does', async () => {
        const fixture: ComponentFixture<ProjectSharingComponent> = TestBed.createComponent(ProjectSharingComponent);
        fixture.componentRef.setInput('projectId', IDS.website);
        fixture.componentRef.setInput('members', undefined);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        document.body.append(root);
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());

        expect(DomTestingUtilities.findButton(root, 'Share by email')).toBeDefined();
        expect(root.textContent).not.toContain('Share with a member');
    });

    test('shares by email in a dialog, and says when an invitation was sent instead', async () => {
        const [fixture, root] = await render();
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);

        const dialog: HTMLDialogElement = await openDialog(fixture, root, 'Share by email');
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Share by email');
        await ProjectsTestingUtilities.type(fixture, dialog.querySelector('input[name="email"]'), 'peter@customer.example');
        await ProjectsTestingUtilities.type(fixture, dialog.querySelector('input[name="name"]'), ' Peter ');
        dialog.querySelector<HTMLInputElement>('input[name="withoutPassword"]')?.click();
        await ProjectsTestingUtilities.render(fixture);
        DomTestingUtilities.findButton(dialog, 'Share by email').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = controller.expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/${IDS.website}/shares` });
        expect(request.request.body).toEqual({ email: 'peter@customer.example', name: 'Peter', role: 'viewer', withoutPassword: true });
        // eslint-disable-next-line unicorn/no-null -- the api answers null for the share of an invitation
        request.flush({ share: null, invitationId: 'd9000000-0000-4000-8000-000000000001' });
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());

        expect(getStatus(root)).toBe('An invitation was sent to peter@customer.example. The project is shared once it is accepted.');
        expect(dialog.open).toBe(false);
    });

    test('shares with a member the app names, and changes the role of a share', async () => {
        const [fixture, root] = await render([PETER, { id: IDS.grace, name: 'Grace Miller' }]);
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);

        // Grace is shared with already, so only Peter is offered
        const shareDialog: HTMLDialogElement = await openDialog(fixture, root, 'Share with a member');
        expect(await ProjectsTestingUtilities.select(fixture, shareDialog, 'Member', 'Peter Brown (peter@customer.example)'))
            .toEqual(['Peter Brown (peter@customer.example)']);
        DomTestingUtilities.findButton(shareDialog, 'Share with a member').click();
        await ProjectsTestingUtilities.render(fixture);
        const share: TestRequest = controller.expectOne({ method: 'PUT', url: `${PROJECTS_BASE_URL}/${IDS.website}/shares/${PETER.id}` });
        expect(share.request.body).toEqual({ role: 'viewer' });
        share.flush({ ...GRACE_SHARE, id: 'c9000000-0000-4000-8000-000000000002', userId: PETER.id, role: 'viewer', user: PETER });
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());
        expect(getStatus(root)).toBe('The project is shared with Peter Brown.');

        // the role may take away what they may do, so it asks first, and shows the role of the share again on cancel
        await ProjectsTestingUtilities.select(fixture, root, 'Role of Grace Miller', 'Editor');
        let dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
        expect(ProjectsTestingUtilities.getText(dialog)).toContain('Make Grace Miller Editor?');
        DomTestingUtilities.findButton(dialog ?? document, 'Cancel').click();
        await ProjectsTestingUtilities.render(fixture);
        controller.expectNone({ method: 'PUT', url: `${PROJECTS_BASE_URL}/${IDS.website}/shares/${IDS.grace}` });
        expect(ProjectsTestingUtilities.getText(root.querySelector('ui-list-item [role="combobox"]'))).toBe('Commenter');

        await ProjectsTestingUtilities.select(fixture, root, 'Role of Grace Miller', 'Editor');
        dialog = document.querySelector('dialog[open]');
        DomTestingUtilities.findButton(dialog ?? document, 'Change the role').click();
        await ProjectsTestingUtilities.render(fixture);
        const role: TestRequest = controller.expectOne({ method: 'PUT', url: `${PROJECTS_BASE_URL}/${IDS.website}/shares/${IDS.grace}` });
        expect(role.request.body).toEqual({ role: 'editor' });
        role.flush({ ...GRACE_SHARE, role: 'editor' });
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());
        expect(getStatus(root)).toBe('The role of Grace Miller is Editor now.');
    });

    test('ends a share after asking', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'End the share with Grace Miller').click();
        await ProjectsTestingUtilities.render(fixture);
        const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
        expect(ProjectsTestingUtilities.getText(dialog)).toContain('End the share with Grace Miller?');
        DomTestingUtilities.findButton(dialog ?? document, 'End the share').click();
        await ProjectsTestingUtilities.render(fixture);

        HttpTestingUtilities.flushNoContent(
            TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: `${PROJECTS_BASE_URL}/${IDS.website}/shares/${IDS.grace}` })
        );
        const shares: ProjectShareModel[] = [];
        await ProjectsTestingUtilities.settle(fixture, { [`GET ${PROJECTS_BASE_URL}/${IDS.website}/shares`]: { status: 200, body: shares } });

        expect(getStatus(root)).toBe('The share with Grace Miller ended.');
        expect(ProjectsTestingUtilities.getText(root)).toContain('The project is shared with nobody yet.');
        expect(GRACE_SHARE.role).toBe('commenter');
    });

    test('keeps the question open when the api refuses to end a share, and hands its refusal to the error handler', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'End the share with Grace Miller').click();
        await ProjectsTestingUtilities.render(fixture);
        const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
        DomTestingUtilities.findButton(dialog ?? document, 'End the share').click();
        await ProjectsTestingUtilities.render(fixture);
        const message: string = 'Only an owner of the project ends a share.';
        const body: ErrorResponseBody = { status: 403, name: 'ForbiddenError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: `${PROJECTS_BASE_URL}/${IDS.website}/shares/${IDS.grace}` })
            .flush(body, { status: 403, statusText: 'Forbidden' });
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());

        expect(errors).toEqual([expect.objectContaining({ status: 403, error: body })]);
        expect(dialog?.open).toBe(true);
        expect(getStatus(root)).toBe('');
        expect(DomTestingUtilities.findButton(root, 'End the share with Grace Miller')).toBeDefined();
    });
});