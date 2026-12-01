import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EBilanzService, provideBookkeepingConfig, provideFiscalYearFilingResolver } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, FISCAL_YEAR_IDS } from '../fixtures/bookkeeping.fixtures';
import { FakeEBilanzBackendOptions } from '../fixtures/fake-e-bilanz-backend-options.model';
import { FakeEBilanzBackend } from '../fixtures/fake-e-bilanz-backend.model';
import { FiscalYearsComponent } from './fiscal-years.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-fiscal-years />',
    imports: [FiscalYearsComponent]
})
class HostComponent {}

const REOPENING_URL: string = `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}/reopening`;
const REASON: string = 'Depreciation of the office equipment missing';

let backend: FakeEBilanzBackend;

/**
 * Renders the fiscal years against the fake backend of the E-Bilanz, which knows whether its E-Bilanz is filed, and
 * opens the fiscal year 2025, which is closed.
 * @param options - How the backend answers.
 * @param withResolver - Whether the dialog asks the E-Bilanz whether it is filed.
 * @param canReopen - Whether the user may reopen it.
 * @returns The fixture and its element.
 */
async function render(options: FakeEBilanzBackendOptions = {}, withResolver: boolean = true, canReopen: boolean = true): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    backend = new FakeEBilanzBackend(options);
    TestBed.configureTestingModule({
        providers: [
            ...BookkeepingTestingUtilities.getEBilanzProviders(backend),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, canReopen }),
            ...withResolver ? [provideFiscalYearFilingResolver(EBilanzService)] : []
        ]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    document.body.append(fixture.nativeElement as HTMLElement);
    await BookkeepingTestingUtilities.renderAnswered(fixture);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    FormTestingUtilities.click(root.querySelector('ui-local-table') ?? root, '2025');
    await BookkeepingTestingUtilities.renderAnswered(fixture);
    return [fixture, root];
}

async function openDialog(fixture: ComponentFixture<HostComponent>, root: HTMLElement): Promise<HTMLDialogElement> {
    FormTestingUtilities.click(getClosing(root), 'Reopen fiscal year');
    const dialog: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (opened == undefined) {
            throw new Error('No dialog is open.');
        }
        return opened;
    });
    await BookkeepingTestingUtilities.renderAnswered(fixture);
    return dialog;
}

function findReason(dialog: HTMLDialogElement): HTMLTextAreaElement | null {
    return dialog.querySelector('textarea[name="reason"]');
}

function getClosing(root: HTMLElement): HTMLElement {
    const closing: HTMLElement | null = root.querySelector('ngx-fiscal-year-closing');
    if (closing == undefined) {
        throw new Error('There is no closing.');
    }
    return closing;
}

async function submit(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement): Promise<void> {
    FormTestingUtilities.click(dialog, 'Reopen fiscal year');
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

function findReopenings(): unknown[] {
    return backend.requests.filter(request => request.method === 'POST' && request.url === REOPENING_URL).map(request => request.body);
}

describe('FiscalYearReopeningDialogComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
        for (const element of document.querySelectorAll('ui-dialog, ngx-host')) {
            element.remove();
        }
    });

    test('offers to reopen a closed fiscal year only to a user who may', async () => {
        const [, root] = await render({}, true, false);

        expect(BookkeepingTestingUtilities.getText(getClosing(root))).toContain('The fiscal year was closed on 02/15/2026.');
        expect(getClosing(root).querySelector('button')).toBeNull();
    });

    test('says what reopening does, requires the reason, and reopens the fiscal year with it', async () => {
        const [fixture, root] = await render({ stage: 'prepared' });
        const dialog: HTMLDialogElement = await openDialog(fixture, root);

        const text: string = BookkeepingTestingUtilities.getText(dialog);
        expect(text).toContain('Reopen the fiscal year 2025?');
        expect(text).toContain('Reopening reverses its closing: the fiscal year is open again, you can post corrections into it, and then close it again.');
        expect(text).toContain('the statements archived at the closing stay archived.');
        // its E-Bilanz isn't filed, so it isn't reopened to correct it
        expect(dialog.querySelector('input[type="checkbox"]')).toBeNull();
        expect(findReason(dialog)?.getAttribute('maxlength')).toBe('500');

        await submit(fixture, dialog);
        expect(findReopenings()).toEqual([]);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('This field is required.');

        await BookkeepingTestingUtilities.type(fixture, findReason(dialog), REASON);
        await submit(fixture, dialog);

        expect(findReopenings()).toEqual([{ reason: REASON, forCorrection: false }]);
        expect(document.querySelector('dialog[open]')).toBeNull();
        const message: HTMLElement | null = getClosing(root).querySelector('p[role="status"]');
        expect(message?.textContent.trim()).toBe('The fiscal year 2025 was reopened. Post the corrections, then close it again.');
        expect(document.activeElement).toBe(message);
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-local-table'))).toContain('Fiscal year 2025 Start 01/01/2025 End 12/31/2025 Status Open');
        expect(backend.getFiscalYears()[0]?.reopenings).toBe(1);
    });

    test('reopens a fiscal year whose E-Bilanz is filed only once the user confirms that it is to correct it', async () => {
        const [fixture, root] = await render({ stage: 'transmitted', transmitter: 'configured' });
        const dialog: HTMLDialogElement = await openDialog(fixture, root);

        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The E-Bilanz of this fiscal year is filed with the tax administration. The year may '
            + 'only be reopened to correct it');
        const checkbox: HTMLInputElement | null = dialog.querySelector('input[type="checkbox"]');
        expect(checkbox?.required).toBe(true);
        expect(BookkeepingTestingUtilities.getText(checkbox?.closest('ui-input-boolean'))).toContain('This reopening is to correct the filed E-Bilanz');
        await BookkeepingTestingUtilities.type(fixture, findReason(dialog), REASON);
        await submit(fixture, dialog);
        expect(findReopenings()).toEqual([]);

        checkbox?.click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        await submit(fixture, dialog);

        expect(findReopenings()).toEqual([{ reason: REASON, forCorrection: true }]);
        expect(document.querySelector('dialog[open]')).toBeNull();
    });

    test('lets the user say whether it corrects filed accounts while the app can\'t tell, and shows the refusal of the api in plain text', async () => {
        const [fixture, root] = await render({ stage: 'transmitted', transmitter: 'configured' }, false);
        const dialog: HTMLDialogElement = await openDialog(fixture, root);
        const checkbox: HTMLInputElement | null = dialog.querySelector('input[type="checkbox"]');
        expect(checkbox?.required).toBe(false);
        expect(BookkeepingTestingUtilities.getText(checkbox?.closest('ui-input-boolean')))
            .toContain('The accounts of this year are filed already, like an E-Bilanz, and this reopening is to correct them');

        await BookkeepingTestingUtilities.type(fixture, findReason(dialog), REASON);
        await submit(fixture, dialog);

        expect(findReopenings()).toEqual([{ reason: REASON, forCorrection: false }]);
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('[role="alert"]')))
            .toBe('Error The E-Bilanz of the fiscal year is filed, and the fiscal year is reopened only to correct it, with forCorrection.');
        expect(dialog.open).toBe(true);
    });

    test.each<[string, FakeEBilanzBackendOptions, string]>([
        [
            'a later fiscal year is closed',
            { laterYearClosed: true },
            'The fiscal year from 2026-01-01 to 2026-12-31 needs to be reopened before the fiscal year before it, as it opened with its closing.'
        ],
        [
            'a transmission of its E-Bilanz has a result that is not known',
            { stage: 'unknown', transmitter: 'configured' },
            'A transmission of the E-Bilanz of the fiscal year may have reached the tax administration, and its result is not known. Settle it '
            + 'before the fiscal year is reopened.'
        ],
        [
            'a transmission of its E-Bilanz is running',
            { stage: 'sending', transmitter: 'configured', transmissionDurationInMs: 600_000 },
            'The E-Bilanz of the fiscal year is being sent, or filed by hand, right now.'
        ]
    ])('shows why the api refuses it while %s, and stays open', async (_, options, refusal) => {
        const [fixture, root] = await render(options);
        const dialog: HTMLDialogElement = await openDialog(fixture, root);

        await BookkeepingTestingUtilities.type(fixture, findReason(dialog), REASON);
        dialog.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        await submit(fixture, dialog);

        expect(findReopenings()).toHaveLength(1);
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('[role="alert"]'))).toBe(`Error ${refusal}`);
        expect(dialog.open).toBe(true);
        expect(backend.getFiscalYears()[0]?.closedAt).not.toBeNull();
    });
});
