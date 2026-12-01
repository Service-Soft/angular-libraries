// the DialogService renders the dialogs into the body, so the tests find them there.
import { TestBed } from '@angular/core/testing';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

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
});