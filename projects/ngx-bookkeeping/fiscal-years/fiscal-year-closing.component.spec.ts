import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AnnualStatementComponent } from '@service-soft/ngx-bookkeeping/annual-statement';
import { EBilanzService, provideBookkeepingConfig, provideFiscalYearFilingResolver } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, FISCAL_YEAR_IDS } from '../fixtures/bookkeeping.fixtures';
import { FakeEBilanzBackendOptions } from '../fixtures/fake-e-bilanz-backend-options.model';
import { FakeEBilanzBackend } from '../fixtures/fake-e-bilanz-backend.model';

@Component({
    selector: 'ngx-host',
    template: '<ngx-annual-statement [fiscalYearId]="fiscalYearId" />',
    imports: [AnnualStatementComponent]
})
class HostComponent {
    protected readonly fiscalYearId: string = FISCAL_YEAR_IDS.year2025;
}

const REOPENING_URL: string = `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}/reopening`;
const REASON: string = 'Depreciation of the office equipment missing';

let backend: FakeEBilanzBackend;

/**
 * Renders the annual statement against the fake backend of the E-Bilanz, which knows whether its E-Bilanz is filed,
 * of the fiscal year 2025, which is closed, at its closing.
 * @param options - How the backend answers.
 * @param withResolver - Whether the dialog asks the E-Bilanz whether it is filed.
 * @param canReopen - Whether the user may reopen it.
 * @param errors - The list the errors the app reports are added to, like a refusal of the api.
 * @returns The fixture and its element.
 */
async function render(
    options: FakeEBilanzBackendOptions = {},
    withResolver: boolean = true,
    canReopen: boolean = true,
    errors: unknown[] = []
): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    backend = new FakeEBilanzBackend(options);
    TestBed.configureTestingModule({
        providers: [
            ...BookkeepingTestingUtilities.getEBilanzProviders(backend),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, canReopen }),
            ...withResolver ? [provideFiscalYearFilingResolver(EBilanzService)] : [],
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    document.body.append(fixture.nativeElement as HTMLElement);
    await BookkeepingTestingUtilities.renderAnswered(fixture);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    // a closed year opens at a later step: the closing is a step done before, chosen by its name above the steps
    const closing: HTMLButtonElement | undefined = [...root.querySelectorAll<HTMLButtonElement>('ui-stepper-header button')]
        .find(button => button.textContent.includes('Closing'));
    closing?.click();
    await BookkeepingTestingUtilities.renderAnswered(fixture);
    return [fixture, root];
}

async function openDialog(fixture: ComponentFixture<HostComponent>, root: HTMLElement): Promise<HTMLDialogElement> {
    FormTestingUtilities.click(getClosing(root), 'Reopen fiscal year');
    // it loads whether the E-Bilanz is filed first, and then the form and its fields
    const dialog: HTMLDialogElement = await vi.waitFor(async () => {
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        const opened: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (opened == undefined || findReason(opened) == undefined) {
            throw new Error('The form is not open.');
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

// the message of the refusal of the api the ErrorHandler got last
function findRefusal(errors: unknown[]): string | undefined {
    return ErrorResponseUtilities.findMessage(errors.at(-1));
}

function findReopenings(): unknown[] {
    return backend.requests.filter(request => request.method === 'POST' && request.url === REOPENING_URL).map(request => request.body);
}

describe('FiscalYearClosingComponent', () => {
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
        // open again, it can be closed again
        expect(getClosing(root).querySelector('ui-input-select')).not.toBeNull();
        expect([...root.querySelectorAll('ui-form:not([hidden]) button')].map(button => button.textContent.trim())).toContain('Close fiscal year');
        expect(backend.getFiscalYears()[0]?.reopenings).toBe(1);
    });

    test('reopens a fiscal year whose E-Bilanz is filed only once the user confirms that it is to correct it', async () => {
        const [fixture, root] = await render({ stage: 'transmitted', transmitter: 'configured' });
        const dialog: HTMLDialogElement = await openDialog(fixture, root);

        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-callout'))).toContain('The E-Bilanz of this fiscal year is filed with the tax administration. The year may '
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

    test('lets the user say whether it corrects filed accounts while the app can\'t tell, and hands a refusal of the api on to the ErrorHandler', async () => {
        const errors: unknown[] = [];
        const [fixture, root] = await render({ stage: 'transmitted', transmitter: 'configured' }, false, true, errors);
        const dialog: HTMLDialogElement = await openDialog(fixture, root);
        const checkbox: HTMLInputElement | null = dialog.querySelector('input[type="checkbox"]');
        expect(checkbox?.required).toBe(false);
        expect(BookkeepingTestingUtilities.getText(checkbox?.closest('ui-input-boolean')))
            .toContain('The accounts of this year are filed already, like an E-Bilanz, and this reopening is to correct them');

        await BookkeepingTestingUtilities.type(fixture, findReason(dialog), REASON);
        await submit(fixture, dialog);

        expect(findReopenings()).toEqual([{ reason: REASON, forCorrection: false }]);
        await vi.waitFor(() => expect(findRefusal(errors))
            .toBe('The E-Bilanz of the fiscal year is filed, and the fiscal year is reopened only to correct it, with forCorrection.'));
        expect(dialog.open).toBe(true);

        // the user says that it corrects them now
        dialog.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        await submit(fixture, dialog);
        expect(findReopenings().at(-1)).toEqual({ reason: REASON, forCorrection: true });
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
    ])('hands on why the api refuses it while %s, and stays open', async (_, options, refusal) => {
        const errors: unknown[] = [];
        const [fixture, root] = await render(options, true, true, errors);
        const dialog: HTMLDialogElement = await openDialog(fixture, root);

        await BookkeepingTestingUtilities.type(fixture, findReason(dialog), REASON);
        dialog.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        await submit(fixture, dialog);

        expect(findReopenings()).toHaveLength(1);
        await vi.waitFor(() => expect(findRefusal(errors)).toBe(refusal));
        expect(dialog.open).toBe(true);
        expect(backend.getFiscalYears()[0]?.closedAt).not.toBeNull();
    });
});