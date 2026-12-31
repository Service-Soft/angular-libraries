import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { FakeFileMirrorBackendOptions } from '../fixtures/fake-file-mirror-backend-options.model';
import { FakeFileMirrorBackend } from '../fixtures/fake-file-mirror-backend.model';
import { WebDavTestingUtilities } from '../fixtures/web-dav-testing.utilities';
import { SHARED_FOLDER_PATH, WEB_DAV_IDS } from '../fixtures/web-dav.fixtures';
import { FileMirrorShareLinkComponent } from './file-mirror-share-link.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-web-dav-share-link [connectionId]="connectionId()" [path]="path()" [expiresOn]="expiresOn()" />',
    imports: [FileMirrorShareLinkComponent]
})
class HostComponent {
    readonly connectionId: WritableSignal<string> = signal(WEB_DAV_IDS.nextcloud);

    readonly path: WritableSignal<string> = signal(SHARED_FOLDER_PATH);

    readonly expiresOn: WritableSignal<string | undefined> = signal(undefined);
}

let backend: FakeFileMirrorBackend;
// the errors the ErrorHandler of the app got.
let errors: unknown[];

/**
 * The texts the clipboard of the browser was handed.
 */
let copied: string[];

/**
 * Renders the share link against a fake backend.
 * @param options - How the backend answers.
 * @returns The fixture and its element.
 */
async function render(options: FakeFileMirrorBackendOptions = {}): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    backend = new FakeFileMirrorBackend(options);
    errors = [];
    TestBed.configureTestingModule({
        providers: [
            ...WebDavTestingUtilities.getFileMirrorProviders(backend, { dateFormat: { dateStyle: 'medium' } }),
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    document.body.append(fixture.nativeElement as HTMLElement);
    await WebDavTestingUtilities.render(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getStatus(root: HTMLElement): string {
    return WebDavTestingUtilities.getText(root.querySelector('p[role="status"]'));
}

describe('FileMirrorShareLinkComponent', () => {
    beforeEach(() => {
        document.body.replaceChildren();
        copied = [];
        // jsdom has no clipboard, which is a boundary of the browser
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
                writeText: (text: string): Promise<void> => {
                    copied.push(text);
                    return Promise.resolve();
                }
            }
        });
    });

    afterEach(() => {
        Reflect.deleteProperty(navigator, 'clipboard');
    });

    test('shows the link of the path once asked for, with when it expires, and gives the focus to its copy button', async () => {
        const [fixture, root] = await render();
        fixture.componentInstance.expiresOn.set('2027-01-31');
        await WebDavTestingUtilities.render(fixture);

        expect(root.querySelector('a')).toBeNull();
        DomTestingUtilities.findButton(root, 'Share by link').click();
        await WebDavTestingUtilities.render(fixture);

        expect(backend.requests.at(-1)?.body).toEqual({ connectionId: WEB_DAV_IDS.nextcloud, path: SHARED_FOLDER_PATH, expiresOn: '2027-01-31' });
        const link: HTMLAnchorElement | null = root.querySelector('a');
        expect(link?.href).toBe(backend.getShareLinks()[0]?.url);
        expect(link?.rel).toBe('noopener noreferrer');
        expect(WebDavTestingUtilities.getText(root)).toContain('Expires at the end of Jan 31, 2027');
        expect(getStatus(root)).toBe('Shared by the link below.');
        expect(document.activeElement).toBe(DomTestingUtilities.findButton(root, 'Copy the link'));
    });

    test('copies the link, and says when the browser refused to', async () => {
        const [fixture, root] = await render();
        DomTestingUtilities.findButton(root, 'Share by link').click();
        await WebDavTestingUtilities.render(fixture);

        DomTestingUtilities.findButton(root, 'Copy the link').click();
        await WebDavTestingUtilities.render(fixture);
        expect(copied).toEqual([backend.getShareLinks()[0]?.url]);
        expect(getStatus(root)).toBe('The link was copied.');

        Reflect.deleteProperty(navigator, 'clipboard');
        DomTestingUtilities.findButton(root, 'Copy the link').click();
        await WebDavTestingUtilities.render(fixture);
        expect(WebDavTestingUtilities.getText(root.querySelector('[role="alert"] p'))).toBe('The link couldn\'t be copied. Select it and copy it yourself.');
    });

    test('revokes the link after a question that says what happens, and shares a new one afterwards', async () => {
        const [fixture, root] = await render();
        DomTestingUtilities.findButton(root, 'Share by link').click();
        await WebDavTestingUtilities.render(fixture);
        const first: string | undefined = root.querySelector('a')?.href;

        DomTestingUtilities.findButton(root, 'Revoke the link').click();
        await WebDavTestingUtilities.render(fixture);
        const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
        expect(WebDavTestingUtilities.getText(dialog)).toContain('Revoke the link?');
        expect(WebDavTestingUtilities.getText(dialog)).toContain('The link opens nothing from then on, for everyone who has it.');
        DomTestingUtilities.findButton(dialog ?? document, 'Revoke the link').click();
        await WebDavTestingUtilities.render(fixture);

        expect(backend.requests.at(-1)?.method).toBe('DELETE');
        expect(root.querySelector('a')).toBeNull();
        expect(getStatus(root)).toBe('The link was revoked.');
        expect(document.activeElement).toBe(DomTestingUtilities.findButton(root, 'Share by link'));
        DomTestingUtilities.findButton(root, 'Share by link').click();
        await WebDavTestingUtilities.render(fixture);
        expect(root.querySelector('a')?.href).not.toBe(first);
    });

    test('keeps the link when the question is cancelled', async () => {
        const [fixture, root] = await render();
        DomTestingUtilities.findButton(root, 'Share by link').click();
        await WebDavTestingUtilities.render(fixture);

        DomTestingUtilities.findButton(root, 'Revoke the link').click();
        await WebDavTestingUtilities.render(fixture);
        DomTestingUtilities.findButton(document.querySelector('dialog[open]') ?? document, 'Cancel').click();
        await WebDavTestingUtilities.render(fixture);

        expect(backend.requests.map(request => request.method)).toEqual(['POST']);
        expect(root.querySelector('a')).not.toBeNull();
    });

    test('hands the refusal of a connection that is not to a Nextcloud, or a path that holds nothing, to the error handler', async () => {
        const [fixture, root] = await render({ emptyPaths: ['files/agency/Customers/Nobody'] });
        fixture.componentInstance.connectionId.set(WEB_DAV_IDS.officeServer);
        await WebDavTestingUtilities.render(fixture);

        DomTestingUtilities.findButton(root, 'Share by link').click();
        await WebDavTestingUtilities.render(fixture);
        const notNextcloud: string = 'A share link needs a connection to a Nextcloud, and the WebDAV connection "Office server" is to another server.';
        expect(errors).toEqual([expect.objectContaining({ status: 400, error: { status: 400, name: 'BadRequestError', message: notNextcloud, paragraphs: [notNextcloud] } })]);

        fixture.componentInstance.connectionId.set(WEB_DAV_IDS.nextcloud);
        fixture.componentInstance.path.set('files/agency/Customers/Nobody');
        await WebDavTestingUtilities.render(fixture);
        DomTestingUtilities.findButton(root, 'Share by link').click();
        await WebDavTestingUtilities.render(fixture);
        const nothing: string = 'The WebDAV server has nothing at the path.';
        expect(errors[1]).toEqual(expect.objectContaining({ status: 404, error: { status: 404, name: 'NotFoundError', message: nothing, paragraphs: [nothing] } }));
        expect(root.querySelector('a')).toBeNull();
    });

    test('forgets the link once the path changes', async () => {
        const [fixture, root] = await render();
        DomTestingUtilities.findButton(root, 'Share by link').click();
        await WebDavTestingUtilities.render(fixture);

        fixture.componentInstance.path.set('files/agency/Customers/Grace Hopper');
        await WebDavTestingUtilities.render(fixture);

        expect(root.querySelector('a')).toBeNull();
        expect(DomTestingUtilities.findButton(root, 'Share by link')).toBeDefined();
    });
});