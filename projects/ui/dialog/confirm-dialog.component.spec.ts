// the DialogService renders the dialogs into the body, so the tests find them there.
import { TestBed } from '@angular/core/testing';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ConfirmDialogData } from './confirm-dialog-data.model';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { DialogService } from './dialog.service';

function findDialog(): HTMLDialogElement {
    const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
    if (dialog == undefined) {
        throw new Error('No dialog is open.');
    }
    return dialog;
}

function findButton(text: string): HTMLButtonElement | undefined {
    return [...findDialog().querySelectorAll('button')].find(button => button.textContent.trim() === text);
}

/**
 * A run the test decides the end of.
 */
type Deferred = {
    /**
     * What the run waits for.
     */
    promise: Promise<void>,
    /**
     * Ends it.
     */
    resolve: () => void,
    /**
     * Ends it with an error.
     */
    reject: (error: Error) => void
};

function createDeferred(): Deferred {
    let resolveRun: () => void = () => undefined;
    let rejectRun: (error: Error) => void = () => undefined;
    const promise: Promise<void> = new Promise((resolve, reject) => {
        resolveRun = resolve;
        rejectRun = reject;
    });
    return { promise, resolve: () => resolveRun(), reject: error => rejectRun(error) };
}

describe('ConfirmDialogComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('confirms once the user checked its confirmation', async () => {
        const closed: Promise<boolean | undefined> = TestBed.inject(DialogService).open<boolean>(ConfirmDialogComponent, {
            title: 'Delete the customer?',
            paragraphs: [],
            confirmButtonLabel: 'Delete',
            cancelButtonLabel: 'Cancel',
            confirmation: 'I know that the invoices are deleted with it'
        }).closed;
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findButton('Delete')?.disabled).toBe(true);
        });

        FormTestingUtilities.findLabelledInput(findDialog(), 'I know that the invoices are deleted with it')?.click();
        TestBed.tick();
        expect(findButton('Delete')?.disabled).toBe(false);
        findButton('Delete')?.click();
        expect(await closed).toBe(true);
    });

    test('confirms right away without a confirmation', async () => {
        const closed: Promise<boolean | undefined> = TestBed.inject(DialogService).open<boolean>(ConfirmDialogComponent, {
            title: 'Archive the customer?',
            paragraphs: [],
            confirmButtonLabel: 'Archive',
            cancelButtonLabel: 'Cancel'
        }).closed;
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findButton('Archive')?.disabled).toBe(false);
        });
        findButton('Archive')?.click();
        expect(await closed).toBe(true);
    });
    test('answers whether the user confirmed, also when they cancelled or pressed escape', async () => {
        const dialogService: DialogService = TestBed.inject(DialogService);
        const data: ConfirmDialogData = {
            title: 'Archive the customer?',
            paragraphs: [],
            confirmButtonLabel: 'Archive',
            cancelButtonLabel: 'Cancel'
        };
        const answers: Promise<boolean>[] = [];

        for (const action of [() => findButton('Archive')?.click(), () => findButton('Cancel')?.click(), () => findDialog().close()]) {
            answers.push(dialogService.confirm(ConfirmDialogComponent, data));
            await vi.waitFor(() => {
                TestBed.tick();
                expect(findButton('Archive')).toBeDefined();
            });
            action();
            await answers.at(-1);
        }

        expect(await Promise.all(answers)).toEqual([true, false, false]);
    });

    test('runs what was confirmed with a spinner, stays open while it runs, and when it fails', async () => {
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        const runs: Deferred[] = [createDeferred(), createDeferred()];
        let started: number = 0;
        const closed: Promise<boolean | undefined> = TestBed.inject(DialogService).open<boolean>(ConfirmDialogComponent, {
            title: 'Delete the customer?',
            paragraphs: [],
            confirmButtonLabel: 'Delete',
            cancelButtonLabel: 'Cancel',
            run: async () => await runs[started++].promise
        }).closed;
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findButton('Delete')).toBeDefined();
        });

        findButton('Delete')?.click();
        TestBed.tick();
        expect(findButton('Delete')?.getAttribute('aria-busy')).toBe('true');
        expect(findButton('Cancel')?.disabled).toBe(true);
        // escape doesn't close it while the deletion runs, which would leave its end without a dialog
        expect(findDialog().getAttribute('closedby')).toBe('none');
        const escape: Event = new Event('cancel', { cancelable: true });
        findDialog().dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(true);

        runs[0].reject(new Error('The customer has open invoices.'));
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findButton('Delete')?.hasAttribute('aria-busy')).toBe(false);
        });
        expect(errors).toEqual([new Error('The customer has open invoices.')]);
        expect(findDialog().hasAttribute('closedby')).toBe(false);

        findButton('Delete')?.click();
        runs[1].resolve();
        expect(await closed).toBe(true);
    });
});