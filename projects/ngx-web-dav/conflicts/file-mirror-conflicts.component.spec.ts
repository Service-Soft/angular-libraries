import { Component, ErrorHandler, inject, Injectable, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { MirroredFileConflictResolution, MirroredFileModel } from 'zibri-contract';

import { FakeFileMirrorBackendOptions } from '../fixtures/fake-file-mirror-backend-options.model';
import { FakeFileMirrorBackend } from '../fixtures/fake-file-mirror-backend.model';
import { WebDavTestingUtilities } from '../fixtures/web-dav-testing.utilities';
import { CHANGED_MIRRORED_FILE, MIRRORED_FILE_IDS } from '../fixtures/web-dav.fixtures';
import { FileMirrorConflictsComponent } from './file-mirror-conflicts.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-web-dav-conflicts [canManage]="canManage()" />',
    imports: [FileMirrorConflictsComponent]
})
class HostComponent {
    readonly canManage: WritableSignal<boolean> = signal(true);
}

let backend: FakeFileMirrorBackend;
// the errors the ErrorHandler of the app got.
let errors: unknown[];

// the invoices of the app, like its service that reads them from the api. One of them can't be read.
@Injectable({ providedIn: 'root' })
class InvoiceNumbersService {
    readonly loadedIds: string[] = [];

    async resolveLabel(invoiceId: string): Promise<string> {
        if (invoiceId === '2026-038') {
            throw new Error('The invoice 2026-038 could not be read.');
        }
        this.loadedIds.push(invoiceId);
        return await Promise.resolve(`Invoice ${invoiceId}`);
    }
}

// the ErrorHandler of the app, which keeps what it was handed instead of logging it
class RecordingErrorHandler extends ErrorHandler {
    readonly errors: unknown[] = [];

    override handleError(error: unknown): void {
        this.errors.push(error);
    }
}

/**
 * Renders the conflicts with a loader for the labels of invoices, which records what it loads.
 * @param pageSize - How many conflicts a page shows.
 * @returns The fixture, its element, the invoices the loader read and the ErrorHandler.
 */
async function renderWithLoader(pageSize: number = 20): Promise<[ComponentFixture<HostComponent>, HTMLElement, InvoiceNumbersService, RecordingErrorHandler]> {
    const errorHandler: RecordingErrorHandler = new RecordingErrorHandler();
    backend = new FakeFileMirrorBackend();
    TestBed.configureTestingModule({
        providers: [
            ...WebDavTestingUtilities.getFileMirrorProviders(backend, {
                conflictsPageSize: pageSize,
                sourceLabelLoaders: { invoice: async invoiceId => await inject(InvoiceNumbersService).resolveLabel(invoiceId) }
            }),
            { provide: ErrorHandler, useValue: errorHandler }
        ]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    document.body.append(fixture.nativeElement as HTMLElement);
    await WebDavTestingUtilities.render(fixture);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    await vi.waitFor(async () => {
        await WebDavTestingUtilities.render(fixture);
        expect(getSources(root)).toContain('Invoice 2026-041');
    });
    return [fixture, root, TestBed.inject(InvoiceNumbersService), errorHandler];
}

function getSources(root: HTMLElement): string[] {
    return findRows(root).map(row => WebDavTestingUtilities.getText(row.querySelector('dl dd:last-of-type')));
}

/**
 * Renders the conflicts against a fake backend, in English with times in UTC.
 * @param canManage - Whether the user resolves conflicts.
 * @param options - How the backend answers.
 * @param pageSize - How many conflicts a page shows.
 * @returns The fixture and its element.
 */
async function render(canManage: boolean = true, options: FakeFileMirrorBackendOptions = {}, pageSize: number = 20): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    backend = new FakeFileMirrorBackend(options);
    errors = [];
    TestBed.configureTestingModule({
        providers: [
            ...WebDavTestingUtilities.getFileMirrorProviders(backend, { conflictsPageSize: pageSize, dateTimeFormat: { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' } }),
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    await WebDavTestingUtilities.render(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findRows(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>('ui-list-item')];
}

function findRow(root: HTMLElement, name: string): HTMLElement {
    const row: HTMLElement | undefined = findRows(root).find(candidate => WebDavTestingUtilities.getText(candidate.querySelector('ui-heading')) === name);
    if (row == undefined) {
        throw new Error(`There is no conflict "${name}".`);
    }
    return row;
}

function getStatus(root: HTMLElement): string {
    return WebDavTestingUtilities.getText(root.querySelector('p[role="status"]'));
}

/**
 * Answers the question that opened with a button of it.
 * @param fixture - The fixture.
 * @param button - The text of the button.
 * @returns What the question said.
 */
async function answer(fixture: ComponentFixture<unknown>, button: string): Promise<string> {
    await WebDavTestingUtilities.render(fixture);
    const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
    const text: string = WebDavTestingUtilities.getText(dialog);
    DomTestingUtilities.findButton(dialog ?? document, button).click();
    await WebDavTestingUtilities.render(fixture);
    return text;
}

describe('FileMirrorConflictsComponent', () => {
    beforeEach(() => {
        document.body.replaceChildren();
    });

    test('lists the files in conflict the latest first, with where they are now, the conflict in words, when and what of, and no buttons without canManage', async () => {
        const [, root] = await render(false);

        expect(WebDavTestingUtilities.getText(root.querySelector('h2'))).toBe('Files in conflict');
        expect(findRows(root).map(row => WebDavTestingUtilities.getText(row))).toEqual([
            '2026-041.pdf Conflict Somebody changed the file in the folder since it was mirrored Mirrored to files/agency/Customers/Ada Lovelace/Invoices/2026-041.pdf '
            + 'Found Nov 20, 2026, 2:05 PM Source invoice 2026-041',
            '2026-038.pdf Conflict Somebody changed the file in the folder since it was mirrored Mirrored to files/agency/Customers/Grace Hopper/Invoices/2026-038.pdf '
            + 'Now at files/agency/Customers/Grace Hopper/Archive/2026-038 signed.pdf Found Nov 18, 2026, 10:45 AM Source invoice 2026-038',
            'Q3.pdf Conflict The file is no longer where it was mirrored to Mirrored to Reports/2026/Q3.pdf Found Nov 12, 2026, 7:20 AM Source report q3-2026'
        ]);
        expect(root.querySelector('time')?.getAttribute('datetime')).toBe('2026-11-20T14:05:00.000Z');
        expect(root.querySelectorAll('h3')).toHaveLength(3);
        expect(root.querySelectorAll('button')).toHaveLength(0);
    });

    test('names what a file is of as the loader of its source type loads it, and by its type and id without one', async () => {
        const [, root, , errorHandler] = await renderWithLoader();

        expect(getSources(root)).toEqual(['Invoice 2026-041', 'invoice 2026-038', 'report q3-2026']);
        expect(errorHandler.errors).toEqual([new Error('The invoice 2026-038 could not be read.')]);
    });

    test('keeps what the files are of when the conflicts load again, without running a loader twice', async () => {
        const [fixture, root, invoices] = await renderWithLoader(2);

        DomTestingUtilities.findButton(root.querySelector('ui-pagination') ?? root, '2').click();
        await WebDavTestingUtilities.render(fixture);
        DomTestingUtilities.findButton(findRow(root, 'Q3.pdf'), 'Stop mirroring').click();
        await answer(fixture, 'Stop mirroring');

        expect(backend.requests.filter(request => request.method === 'GET').map(request => request.params.get('page'))).toEqual(['1', '2', '1']);
        expect(getSources(root)).toEqual(['Invoice 2026-041', 'invoice 2026-038']);
        expect(invoices.loadedIds).toEqual(['2026-041']);
    });

    test('overwrites a file with our version after a question that says what happens, and gives the focus to the next one', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(findRow(root, '2026-041.pdf'), 'Overwrite with our version').click();
        const question: string = await answer(fixture, 'Overwrite with our version');

        expect(question).toContain(`Overwrite ${CHANGED_MIRRORED_FILE.path} with our version?`);
        expect(question).toContain('What somebody changed in the file is replaced');
        expect(backend.requests.at(-1)?.body).toEqual({ resolution: MirroredFileConflictResolution.OVERWRITE });
        expect(findRows(root).map(row => WebDavTestingUtilities.getText(row.querySelector('ui-heading')))).toEqual(['2026-038.pdf', 'Q3.pdf']);
        expect(getStatus(root)).toBe(`${CHANGED_MIRRORED_FILE.path} was overwritten with our version.`);
        expect(document.activeElement).toBe(DomTestingUtilities.findButton(findRow(root, '2026-038.pdf'), 'Overwrite with our version'));
    });

    test('stops mirroring a file after a question that says what happens', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(findRow(root, 'Q3.pdf'), 'Stop mirroring').click();
        const question: string = await answer(fixture, 'Stop mirroring');

        expect(question).toContain('Stop mirroring Reports/2026/Q3.pdf?');
        expect(question).toContain('A later version mirrored to its path is a new file');
        expect(backend.requests.at(-1)?.url).toContain(`/conflicts/${MIRRORED_FILE_IDS.missing}/resolution`);
        expect(backend.requests.at(-1)?.body).toEqual({ resolution: MirroredFileConflictResolution.STOP_MIRRORING });
        expect(getStatus(root)).toBe('Reports/2026/Q3.pdf is no longer mirrored.');
        expect(findRows(root)).toHaveLength(2);
    });

    test('resolves nothing when the question is cancelled', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(findRow(root, 'Q3.pdf'), 'Stop mirroring').click();
        await answer(fixture, 'Cancel');

        expect(backend.requests.map(request => request.method)).toEqual(['GET']);
        expect(findRows(root)).toHaveLength(3);
    });

    test('keeps the question open and the file when the api refuses, and hands its refusal to the error handler', async () => {
        const [fixture, root] = await render(true, { serverDown: true });

        DomTestingUtilities.findButton(findRow(root, '2026-041.pdf'), 'Overwrite with our version').click();
        await answer(fixture, 'Overwrite with our version');

        const message: string = 'The WebDAV server cannot be reached.';
        expect(errors).toEqual([expect.objectContaining({ status: 503, error: { status: 503, name: 'ServiceUnavailableError', message, paragraphs: [message] } })]);
        expect(document.querySelector('dialog[open]')).not.toBeNull();
        expect(findRows(root)).toHaveLength(3);
        expect(getStatus(root)).toBe('');
    });

    test('shows the conflicts a page at a time, and the page before once the last one of a page is resolved', async () => {
        const [fixture, root] = await render(true, {}, 2);

        DomTestingUtilities.findButton(root.querySelector('ui-pagination') ?? root, '2').click();
        await WebDavTestingUtilities.render(fixture);
        expect(findRows(root).map(row => WebDavTestingUtilities.getText(row.querySelector('ui-heading')))).toEqual(['Q3.pdf']);
        DomTestingUtilities.findButton(findRow(root, 'Q3.pdf'), 'Stop mirroring').click();
        await answer(fixture, 'Stop mirroring');

        expect(backend.requests.filter(request => request.method === 'GET').map(request => request.params.get('page'))).toEqual(['1', '2', '1']);
        expect(findRows(root).map(row => WebDavTestingUtilities.getText(row.querySelector('ui-heading')))).toEqual(['2026-041.pdf', '2026-038.pdf']);
        expect(root.querySelector('ui-pagination')).toBeNull();
    });

    test('says when no file is in conflict', async () => {
        const conflicts: MirroredFileModel[] = [];
        const [, root] = await render(true, { conflicts });

        expect(WebDavTestingUtilities.getText(root.querySelector('ui-list'))).toBe('No file is in conflict.');
        expect(findRows(root)).toHaveLength(0);
    });

    test('says when the conflicts couldn\'t be loaded', async () => {
        const [, root] = await render(true, { unavailable: true });

        expect(WebDavTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe('The conflicts couldn\'t be loaded.');
        expect(WebDavTestingUtilities.getText(root)).not.toContain('No file is in conflict.');
    });
});