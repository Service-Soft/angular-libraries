import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookkeepingConfigChanges, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { BookkeepingFiscalYearProposalModel, ErrorResponseBody, FiscalYearModel, HgbPerformanceModel, PostingRulesModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS,
    BOOKKEEPING_BASE_URL,
    ENTRY_IDS,
    ENTRY_PAGE_2026,
    FISCAL_YEAR_2025,
    FISCAL_YEAR_2026,
    FISCAL_YEAR_IDS,
    FISCAL_YEAR_PROPOSAL_2027,
    FISCAL_YEAR_REQUIREMENTS_2026,
    FISCAL_YEARS,
    ENTRY_CONFORMANCE_FORM,
    WAIVER_CONFORMANCE_FORM,
    PENSION_ACCOUNT_CONFORMANCE_FORM,
    PERFORMANCE_CONFORMANCE_FORM,
    POSTING_RULE_SET_2026,
    POSTING_RULES,
    toJson } from '../fixtures/bookkeeping.fixtures';
import { provideBookkeepingEntityDefinitions } from './bookkeeping-entity-definitions.provider';
import { FiscalYearsComponent } from './fiscal-years.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-fiscal-years canManage />',
    imports: [FiscalYearsComponent]
})
class HostComponent {}

@Component({
    selector: 'ngx-reading-host',
    template: '<ngx-fiscal-years />',
    imports: [FiscalYearsComponent]
})
class ReadingHostComponent {}

const FISCAL_YEAR_2027: FiscalYearModel = {
    ...FISCAL_YEAR_2026,
    id: '2f8e6d5c-4b32-4031-8c7b-9e5f4d2c8b63',
    start: new Date('2027-01-01T00:00:00.000Z'),
    end: new Date('2027-12-31T00:00:00.000Z'),
    lastSequence: 1
};

/**
 * The errors the ErrorHandler of the app got.
 */
let errors: unknown[];

const POSTING_RULE_SETS_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/posting-rule-sets`;

// the refusal of the api of a fiscal year it needs more of.
const REFUSAL: ErrorResponseBody = {
    status: 409,
    name: 'ConflictError',
    message: 'The fiscal year needs a payables account.',
    paragraphs: ['The fiscal year needs a payables account.']
};

// the first fiscal year of the books as the api proposes it, which names its first day.
const FIRST_PROPOSAL: BookkeepingFiscalYearProposalModel = {
    ...FISCAL_YEAR_PROPOSAL_2027,
    /* eslint-disable unicorn/no-null -- the api answers null for a value it has none of */
    start: null,
    end: null,
    isFirst: true,
    conformanceValues: null,
    postingRules: null,
    /* eslint-enable unicorn/no-null */
    requirements: []
};

const PROPOSAL_PATH: string = `POST ${BOOKKEEPING_BASE_URL}/fiscal-years/proposal`;

function getAnswers(fiscalYears: FiscalYearModel[] = FISCAL_YEARS): Record<string, FakeAnswer> {
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 200, body: toJson(fiscalYears) },
        [POSTING_RULE_SETS_PATH]: { status: 200, body: toJson([POSTING_RULE_SET_2026]) },
        [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: { status: 200, body: toJson(FISCAL_YEAR_REQUIREMENTS_2026) }
    };
}

function configure(config: BookkeepingConfigChanges = {}): void {
    errors = [];
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, ...config }),
            provideBookkeepingEntityDefinitions(),
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
}

async function render<T>(host: Type<T>, answers: Record<string, FakeAnswer> = getAnswers()): Promise<[ComponentFixture<T>, HTMLElement]> {
    const fixture: ComponentFixture<T> = TestBed.createComponent(host);
    await BookkeepingTestingUtilities.settle(fixture, answers);
    return [fixture, fixture.nativeElement as HTMLElement];
}

// the button that adds a rule to a list of the posting rules, like the bank accounts.
function findAddButton(root: HTMLElement, list: string): HTMLButtonElement | undefined {
    return [...root.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent.trim() === `Add to ${list}`);
}

// the values of the rows, without the labels a row stacked on a phone shows before each.
function getRows(root: HTMLElement): string[][] {
    return [...root.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')]
        .map(cell => BookkeepingTestingUtilities.getText(cell.querySelector(':scope > span:not([aria-hidden])') ?? cell)));
}

// the texts of every alert of the dialog: each step of its stepper keeps an empty one, which only takes an error.
function getAlerts(dialog: HTMLDialogElement): string {
    return [...dialog.querySelectorAll('[role="alert"]')].map(alert => BookkeepingTestingUtilities.getText(alert)).join(' ');
}

function getButtonTexts(root: HTMLElement): string[] {
    return [...root.querySelectorAll('button')].map(button => button.textContent.trim());
}

// the buttons of a row are icons, which their names say.
function getButtonNames(row: Element): string[] {
    return [...row.querySelectorAll('button')].map(button => button.getAttribute('aria-label') ?? button.textContent.trim());
}

function findRowButton(root: HTMLElement, name: string): HTMLButtonElement | undefined {
    return root.querySelector<HTMLButtonElement>(`tbody button[aria-label="${name}"]`) ?? undefined;
}

// opens a dialog with a button of the view, and answers what it loads.
async function openDialog(
    fixture: ComponentFixture<unknown>,
    button: HTMLButtonElement | undefined,
    answers: Record<string, FakeAnswer>
): Promise<HTMLDialogElement> {
    button?.click();
    const dialog: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (opened == undefined) {
            throw new Error('No dialog is open.');
        }
        return opened;
    });
    await BookkeepingTestingUtilities.settle(fixture, answers);
    await BookkeepingTestingUtilities.render(fixture);
    return dialog;
}

// opens the dialog that adds a fiscal year, and answers the proposal of the api and the accounts.
async function openCreation(
    fixture: ComponentFixture<unknown>,
    root: HTMLElement,
    proposal: BookkeepingFiscalYearProposalModel = FISCAL_YEAR_PROPOSAL_2027,
    answers: Record<string, FakeAnswer> = {}
): Promise<HTMLDialogElement> {
    const button: HTMLButtonElement | undefined = [...root.querySelectorAll<HTMLButtonElement>('button')]
        .find(candidate => candidate.textContent.trim() === 'Add a fiscal year');
    return await openDialog(fixture, button, {
        ...getAnswers(),
        ...answers,
        [PROPOSAL_PATH]: { status: 200, body: toJson(proposal) }
    });
}

// goes on in the steps of adding a fiscal year by the button of the step that shows, and answers the proposal it asks
// the api for again, and what the forms of the next proposal load again, like the accounts of their selects. The
// requests of the proposal are returned; the request that adds the fiscal year is left to the test.
async function goOn(
    fixture: ComponentFixture<unknown>,
    dialog: HTMLDialogElement,
    proposal: BookkeepingFiscalYearProposalModel = FISCAL_YEAR_PROPOSAL_2027,
    answers: Record<string, FakeAnswer> = {}
): Promise<TestRequest[]> {
    dialog.querySelector<HTMLButtonElement>('ui-form:not([hidden]) button[type="submit"]')?.click();
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        ...answers,
        [PROPOSAL_PATH]: { status: 200, body: toJson(proposal) }
    });
    await BookkeepingTestingUtilities.render(fixture);
    return requests.filter(request => `${request.request.method} ${request.request.url}` === PROPOSAL_PATH);
}

// opens the dialog that changes the open fiscal year 2026, by the action of its row.
async function openEdit(fixture: ComponentFixture<unknown>, root: HTMLElement, answers: Record<string, FakeAnswer> = getAnswers()): Promise<HTMLDialogElement> {
    return await openDialog(fixture, findRowButton(root, 'Edit 2026'), answers);
}

describe('FiscalYearsComponent', () => {
    let removeModalDialogs: () => void = () => undefined;

    afterEach(() => {
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('lists every fiscal year, the latest first, and changes only the open ones', async () => {
        configure();
        const [, root] = await render(HostComponent);

        expect(getRows(root).map(row => row.slice(0, 3))).toEqual([
            ['2026', '01/01/2026 – 12/31/2026', 'Open'],
            ['2025', '01/01/2025 – 12/31/2025', 'Closed']
        ]);
        expect([...root.querySelectorAll('tbody tr')].map(row => getButtonNames(row))).toEqual([['Edit 2026'], []]);
        expect(getButtonTexts(root)).toContain('Add a fiscal year');
    });

    test('adds the fiscal year after the last in steps as the api proposes it, which then shows in the table', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure({ conformances: { 'hgb-corporation': 'HGB for corporations', 'ustg-small-business': 'Small business of § 19 UStG' } });
        const [fixture, root] = await render(HostComponent);

        const note: string = 'Haftungsverhältnisse bestehen nicht.';
        const dialog: HTMLDialogElement = await openCreation(fixture, root, { ...FISCAL_YEAR_PROPOSAL_2027, balanceSheetNote: note });
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('It starts on 01/01/2027, the day after the last fiscal year.');
        expect(dialog.querySelector('input[name="start"]')).toBeNull();
        // the hint of the last day of the first fiscal year of the books isn't the one of a later one
        expect(BookkeepingTestingUtilities.getText(dialog)).not.toContain('The end of its calendar year when empty');
        // the end is unchanged, so the api isn't asked again
        expect(await goOn(fixture, dialog)).toEqual([]);

        // the rules of the legal form show, those the year can choose are offered
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('Rules of the legal form');
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('HGB for corporations');
        expect(dialog.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);
        expect(FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees')?.value).toBe('2');
        // what the api needs on its own is required: the average number of employees and the receivables
        expect(FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees')?.required).toBe(true);
        // the note shows always, prefilled as the api proposes it, required only where the api requires it
        const noteInput: HTMLTextAreaElement | null = dialog.querySelector('textarea[name="balanceSheetNote"]');
        expect([noteInput?.value, noteInput?.required]).toEqual([note, false]);
        expect(await goOn(fixture, dialog)).toEqual([]);

        expect(FormTestingUtilities.findLabelledSelect(dialog, 'Receivables')?.required).toBe(true);
        expect(FormTestingUtilities.findLabelledSelect(dialog, 'Payables')?.required).toBe(false);
        FormTestingUtilities.click(dialog, 'Add a fiscal year');
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years` });
        expect(request.request.body).toEqual({
            end: new Date('2027-12-31T00:00:00.000Z'),
            // eslint-disable-next-line unicorn/no-null -- the dialog sends null for conformances it leaves to the legal form
            conformances: null,
            additionalConformances: [],
            conformanceValues: { 'hgb-corporation': { averageEmployees: 2 } },
            balanceSheetNote: note,
            postingRules: { ...POSTING_RULES, purchaseAccounts: [] }
        });
        request.flush(toJson(FISCAL_YEAR_2027));
        // the table loads them again, with the new one
        await BookkeepingTestingUtilities.settle(fixture, getAnswers([...FISCAL_YEARS, FISCAL_YEAR_2027]));

        expect(getRows(root).map(row => row[0])).toEqual(['2027', '2026', '2025']);
    });

    test('asks the api again once the user chose a rule of a law, and shows only the posting rules that apply then', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const smallBusiness: BookkeepingFiscalYearProposalModel = {
            ...FISCAL_YEAR_PROPOSAL_2027,
            additionalConformances: ['ustg-small-business'],
            additionalConformanceOptions: [],
            postingRules: { ...POSTING_RULES, outputTaxAccounts: [], inputTaxAccounts: [] },
            postingRuleFields: FISCAL_YEAR_PROPOSAL_2027.postingRuleFields.filter(field => field !== 'outputTaxAccounts' && field !== 'inputTaxAccounts')
        };
        const dialog: HTMLDialogElement = await openCreation(fixture, root);
        expect(findAddButton(dialog, 'Output tax')).toBeDefined();
        await goOn(fixture, dialog);

        dialog.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        const [request] = await goOn(fixture, dialog, smallBusiness);

        expect(request?.request.body).toEqual({ end: new Date('2027-12-31T00:00:00.000Z'), additionalConformances: ['ustg-small-business'] });
        // still offered to be taken back, as chosen
        expect(dialog.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true);
        expect(findAddButton(dialog, 'Output tax')).toBeUndefined();
        expect(findAddButton(dialog, 'Input tax')).toBeUndefined();
        expect(findAddButton(dialog, 'Revenue')).toBeDefined();
    });

    test('asks for the first day of the first fiscal year and what the company was before, and shows the notices', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure({ conformances: { 'ustg-small-business': 'Small business of § 19 UStG' } });
        const [fixture, root] = await render(HostComponent, getAnswers([]));
        const notice: string = 'No version of the taxonomy covers this fiscal year: mark its E-Bilanz as filed elsewhere.';
        const proposal: BookkeepingFiscalYearProposalModel = {
            ...FIRST_PROPOSAL,
            // eslint-disable-next-line typescript/no-deprecated -- zibri-contract 3.x requires the deprecated `fields` beside `paths`
            requirements: [{ paths: ['conformanceValues.hgb-corporation.before'], fields: ['founded', 'previousSizeClass'] }],
            notices: [notice]
        };

        const dialog: HTMLDialogElement = await openCreation(fixture, root, proposal);

        expect(dialog.querySelector('input[name="start"]')).not.toBeNull();
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The end of its calendar year when empty');
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-callout'))).toContain(notice);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('Small business of § 19 UStG');
        const before: HTMLElement | null = dialog.querySelector('ui-input-select [role="combobox"]');
        expect(before?.getAttribute('aria-required')).toBe('true');
    });

    test('deletes the latest fiscal year while nothing is in it, once the user confirmed', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const empty: FiscalYearModel = { ...FISCAL_YEAR_2027, lastSequence: 0 };
        const [fixture, root] = await render(HostComponent, getAnswers([...FISCAL_YEARS, empty]));

        // neither one another follows nor one with entries, nor a closed one
        expect([...root.querySelectorAll('tbody tr')].map(row => getButtonNames(row))).toEqual([['Edit 2027', 'Delete 2027'], ['Edit 2026'], []]);
        const dialog: HTMLDialogElement = await openDialog(fixture, findRowButton(root, 'Delete 2027'), {});
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Delete this fiscal year?');
        FormTestingUtilities.click(dialog, 'Delete');
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'DELETE', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${empty.id}` })
            .flush(toJson(empty));
        // the table loads them again, without it
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(getRows(root).map(row => row[0])).toEqual(['2026', '2025']);
    });

    test('hands the refusal of the api to delete a fiscal year to the error handler, and keeps the question open', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const empty: FiscalYearModel = { ...FISCAL_YEAR_2027, lastSequence: 0 };
        const [fixture, root] = await render(HostComponent, getAnswers([...FISCAL_YEARS, empty]));
        const message: string = 'The fiscal year from 2027-01-01 to 2027-12-31 has entries, and is deleted only while it has none.';

        const dialog: HTMLDialogElement = await openDialog(fixture, findRowButton(root, 'Delete 2027'), {});
        FormTestingUtilities.click(dialog, 'Delete');
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'DELETE', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${empty.id}` })
            .flush({ status: 409, name: 'ConflictError', message, paragraphs: [message] }, { status: 409, statusText: 'Conflict' });
        await BookkeepingTestingUtilities.render(fixture);

        expect(errors).toHaveLength(1);
        expect(errors[0]).toBeInstanceOf(HttpErrorResponse);
        expect(dialog.open).toBe(true);
        expect(getRows(root).map(row => row[0])).toEqual(['2027', '2026', '2025']);
    });

    test('shortens the latest fiscal year, asking the api again what it needs with its new end, and shows the notices', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const dialog: HTMLDialogElement = await openEdit(fixture, root);
        const end: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(dialog, 'End');
        expect(end?.readOnly).toBe(false);

        await BookkeepingTestingUtilities.type(fixture, end, '6/30/2026');
        const notice: string = 'Ending on 06/30/2026 changes the fiscal year, which needs the consent of the tax office.';
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers(),
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({ ...FISCAL_YEAR_REQUIREMENTS_2026, notices: [notice] })
            }
        });
        const asked: TestRequest | undefined = BookkeepingTestingUtilities.findRequest(requests, `fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`);
        expect(toJson(asked?.request.body)).toEqual({ end: '2026-06-30T00:00:00.000Z' });
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-callout p'))).toBe(notice);

        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees'), '2.5');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);
        const patch: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}` });
        expect(toJson(patch.request.body)).toEqual({
            // eslint-disable-next-line unicorn/no-null -- the api takes null for a value the fiscal year doesn't have
            balanceSheetNote: null,
            conformanceValues: { 'hgb-corporation': { averageEmployees: 2.5 } },
            end: '2026-06-30T00:00:00.000Z'
        });
    });

    test('keeps the end of a fiscal year another one follows', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        // eslint-disable-next-line unicorn/no-null -- the api answers null for an open fiscal year
        const fiscalYears: FiscalYearModel[] = [{ ...FISCAL_YEAR_2025, closedAt: null }, FISCAL_YEAR_2026];
        const [fixture, root] = await render(HostComponent, getAnswers(fiscalYears));
        const dialog: HTMLDialogElement = await openDialog(fixture, findRowButton(root, 'Edit 2025'), {
            ...getAnswers(fiscalYears),
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}/requirements`]: { status: 200, body: toJson(FISCAL_YEAR_REQUIREMENTS_2026) }
        });
        const end: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(dialog, 'End');

        expect(end?.readOnly).toBe(true);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('Another fiscal year follows, so its end stays');
    });

    test('takes no end more months after the start than the api allows', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const dialog: HTMLDialogElement = await openCreation(fixture, root, { ...FISCAL_YEAR_PROPOSAL_2027, maxMonths: 18 });
        const end: HTMLInputElement | null = FormTestingUtilities.findInput(dialog, 'end');

        await BookkeepingTestingUtilities.type(fixture, end, '7/1/2028');
        expect(end?.checkValidity()).toBe(false);

        await BookkeepingTestingUtilities.type(fixture, end, '6/30/2028');
        expect(end?.checkValidity()).toBe(true);
    });

    test('takes no end more than 12 months after the start of the fiscal year where the api allows 12', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const dialog: HTMLDialogElement = await openCreation(fixture, root);
        const end: HTMLInputElement | null = FormTestingUtilities.findInput(dialog, 'end');

        await BookkeepingTestingUtilities.type(fixture, end, '1/1/2028');

        expect(end?.checkValidity()).toBe(false);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The value is too large.');
        expect(await goOn(fixture, dialog)).toEqual([]);
        expect(dialog.querySelector('ui-form:not([hidden]) input[name="end"]')).not.toBeNull();

        await BookkeepingTestingUtilities.type(fixture, end, '12/31/2027');
        expect(end?.checkValidity()).toBe(true);
    });

    test('takes no end more than 12 months after the start the user gives the first fiscal year', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent, getAnswers([]));
        const dialog: HTMLDialogElement = await openCreation(fixture, root, FIRST_PROPOSAL);
        const end: HTMLInputElement | null = FormTestingUtilities.findInput(dialog, 'end');

        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'start'), '3/15/2025');
        await BookkeepingTestingUtilities.type(fixture, end, '3/15/2026');
        expect(end?.checkValidity()).toBe(false);

        await BookkeepingTestingUtilities.type(fixture, end, '3/14/2026');
        expect(end?.checkValidity()).toBe(true);
    });

    test('says what the fiscal year still needs of several fields, without sending it', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const proposal: BookkeepingFiscalYearProposalModel = {
            ...FISCAL_YEAR_PROPOSAL_2027,
            requirements: [
                {
                    paths: ['balanceSheetNote', 'postingRules.payablesAccountId'],
                    // eslint-disable-next-line typescript/no-deprecated -- zibri-contract 3.x requires the deprecated `fields` beside `paths`
                    fields: ['balanceSheetNote', 'postingRules.payablesAccountId']
                }
            ]
        };

        const dialog: HTMLDialogElement = await openCreation(fixture, root, proposal);
        await goOn(fixture, dialog, proposal);
        await goOn(fixture, dialog, proposal);
        FormTestingUtilities.click(dialog, 'Add a fiscal year');
        await BookkeepingTestingUtilities.render(fixture);

        TestBed.inject(HttpTestingController).expectNone({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years` });
        expect(getAlerts(dialog)).toContain(
            'The fiscal year needs a value for Note below the balance sheet or Payables.'
        );
    });

    test('hands on why the api refused the fiscal year, and stays open', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const dialog: HTMLDialogElement = await openCreation(fixture, root);
        await goOn(fixture, dialog);
        await goOn(fixture, dialog);

        FormTestingUtilities.click(dialog, 'Add a fiscal year');
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years` })
            .flush(REFUSAL, { status: 409, statusText: 'Conflict' });
        await BookkeepingTestingUtilities.render(fixture);

        expect(errors).toEqual([expect.objectContaining({ status: 409, error: REFUSAL })]);
        expect(dialog.open).toBe(true);
        expect(getRows(root).map(row => row[0])).toEqual(['2026', '2025']);
    });

    test('changes the details and the posting rules of an open fiscal year in a dialog, after which the table loads them again', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const dialog: HTMLDialogElement = await openEdit(fixture, root);
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('h2'))).toBe('Fiscal year 2026');
        expect(FormTestingUtilities.findLabelledCombobox(dialog, 'Receivables')?.value).toBe('1400 Receivables');

        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees'), '2.5');
        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(dialog, 'Payables'), '1360 Money in transit');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        const patch: TestRequest = controller.expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}` });
        // eslint-disable-next-line unicorn/no-null -- the api takes null for a value the fiscal year doesn't have
        expect(patch.request.body).toEqual({ conformanceValues: { 'hgb-corporation': { averageEmployees: 2.5 } }, balanceSheetNote: null });
        patch.flush(toJson({ ...FISCAL_YEAR_2026, conformanceValues: { 'hgb-corporation': { averageEmployees: 2.5 } } }));
        await BookkeepingTestingUtilities.render(fixture);
        const put: TestRequest = controller.expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/posting-rule-sets/${POSTING_RULE_SET_2026.id}` });
        expect(put.request.body).toEqual({ ...POSTING_RULES, purchaseAccounts: [], payablesAccountId: ACCOUNT_IDS.transit });
        put.flush(toJson({ ...POSTING_RULE_SET_2026, rules: { ...POSTING_RULES, payablesAccountId: ACCOUNT_IDS.transit } }));
        const reloaded: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(dialog.open).toBe(false);
        expect(reloaded.map(request => request.request.url)).toContain(`${BOOKKEEPING_BASE_URL}/fiscal-years`);
    });

    test('explains the purchases of self-billed invoices behind an info button beside their heading', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);

        const dialog: HTMLDialogElement = await openEdit(fixture, root);

        const button: HTMLButtonElement | null = dialog.querySelector('legend button[aria-label="More information, Purchases of self-billed invoices"]');
        expect(button).not.toBeNull();
        const hint: HTMLElement | null = dialog.querySelector(`[id="${button?.getAttribute('aria-describedby') ?? ''}"]`);
        expect(BookkeepingTestingUtilities.getText(hint)).toContain('A self-billed invoice is one the company issues itself for something it buys');
    });

    test('says that the app has no bank account instead of offering a rule for one', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure({ resolveBankAccounts: async () => await Promise.resolve([]) });
        const [fixture, root] = await render(HostComponent);

        const dialog: HTMLDialogElement = await openEdit(fixture, root);

        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('No bank account is registered yet.');
        expect(findAddButton(dialog, 'Bank accounts')).toBeUndefined();
    });

    test('offers a rule for a bank account only while one is left without a rule', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure({ resolveBankAccounts: async () => await Promise.resolve([{ id: 'checking', label: 'Checking account' }]) });
        const [fixture, root] = await render(HostComponent);
        const dialog: HTMLDialogElement = await openEdit(fixture, root);
        expect(BookkeepingTestingUtilities.getText(dialog)).not.toContain('No bank account is registered yet.');

        const selects: number = dialog.querySelectorAll('ui-input-select').length;
        findAddButton(dialog, 'Bank accounts')?.click();
        await BookkeepingTestingUtilities.render(fixture);

        // the select of the bank account and the one of its account
        expect(dialog.querySelectorAll('ui-input-select')).toHaveLength(selects + 2);
        expect(findAddButton(dialog, 'Bank accounts')).toBeUndefined();
    });

    test('keeps the dialog open and hands on the error of the api while it refuses the posting rules, and adds the first ones of a fiscal year without any', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        // without requirements, so that the api is the one to refuse what is missing
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [POSTING_RULE_SETS_PATH]: { status: 200, body: [] },
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({ ...FISCAL_YEAR_REQUIREMENTS_2026, requirements: [] })
            }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);

        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(dialog, 'Receivables'), '1400 Receivables');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        // the details are unchanged, so only the rules are sent
        controller.expectNone({ method: 'PATCH' });
        const request: TestRequest = controller.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/posting-rule-sets` });
        expect(request.request.body).toEqual({
            fiscalYearId: FISCAL_YEAR_IDS.year2026,
            rules: {
                revenueAccounts: [],
                outputTaxAccounts: [],
                inputTaxAccounts: [],
                paymentDifferenceAccounts: [],
                bankAccounts: [],
                receivablesAccountId: ACCOUNT_IDS.receivables,
                /* eslint-disable unicorn/no-null -- the api takes null for a rule the fiscal year doesn't have */
                payablesAccountId: null,
                purchaseAccounts: [],
                conformanceAccounts: null
                /* eslint-enable unicorn/no-null */
            }
        });
        const message: string = 'The posting rules of the fiscal year need a revenue account.';
        request.flush({ status: 409, name: 'ConflictError', message, paragraphs: [message] }, { status: 409, statusText: 'Conflict' });
        await BookkeepingTestingUtilities.render(fixture);

        expect(dialog.open).toBe(true);
        expect(errors).toEqual([expect.objectContaining({ status: 409, error: { status: 409, name: 'ConflictError', message, paragraphs: [message] } })]);
    });

    test('offers the open accounts in each row of a list of accounts a conformance asks for, and sends the rows', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [POSTING_RULE_SETS_PATH]: { status: 200, body: [] },
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({ ...FISCAL_YEAR_REQUIREMENTS_2026, requirements: [], conformanceForms: [PENSION_ACCOUNT_CONFORMANCE_FORM] })
            }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);

        FormTestingUtilities.click(dialog, 'Add to Pensions paid');
        await BookkeepingTestingUtilities.settle(fixture, answers);
        await BookkeepingTestingUtilities.render(fixture);
        // a select of the accounts, first in the row, instead of a text field for the id
        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(dialog, 'Account'), '1400 Receivables');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Commitment'), 'GF-1');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/posting-rule-sets` });

        expect(request.request.body).toMatchObject({
            rules: { conformanceAccounts: { kstg: { shareholderPensionPaymentAccounts: [{ accountId: ACCOUNT_IDS.receivables, commitmentKey: 'GF-1' }] } } }
        });
    });

    test('shows the problems of the api with the first posting rules of a fiscal year at their fields, and stays open', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [POSTING_RULE_SETS_PATH]: { status: 200, body: [] },
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({ ...FISCAL_YEAR_REQUIREMENTS_2026, requirements: [] })
            }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);

        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(dialog, 'Receivables'), '1400 Receivables');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/posting-rule-sets` });
        // the rules of a new rule set are inside its `rules`, which the form shows at the top
        const message: string = 'The account is closed.';
        request.flush(
            { status: 400, name: 'BadRequestError', message: 'Invalid', paragraphs: [], problems: [{ key: 'rules.receivablesAccountId', code: 'closed', message }] },
            { status: 400, statusText: 'Bad Request' }
        );
        await BookkeepingTestingUtilities.render(fixture);

        expect(dialog.open).toBe(true);
        expect(errors).toEqual([]);
        const receivables: HTMLElement | undefined = FormTestingUtilities.findLabelledCombobox(dialog, 'Receivables');
        expect(BookkeepingTestingUtilities.getText(document.getElementById(receivables?.getAttribute('aria-describedby') ?? ''))).toBe(message);
    });

    test('groups what the conformances ask for by what the app calls them, the values with the details and the accounts with the posting rules', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure({ conformances: { 'hgb-corporation': 'HGB for corporations', 'ug-legal-reserve': 'Legal reserve of a UG' } });
        const [fixture, root] = await render(HostComponent);

        const dialog: HTMLDialogElement = await openEdit(fixture, root);

        expect([...dialog.querySelectorAll('[role="tab"]')].map(tab => BookkeepingTestingUtilities.getText(tab))).toEqual(['For the statements', 'Posting rules']);
        const legends: string[] = [...dialog.querySelectorAll('legend')].map(legend => BookkeepingTestingUtilities.getText(legend));
        expect(legends).toEqual(expect.arrayContaining(['What the rules ask for', 'HGB for corporations', 'Accounts the rules ask for', 'Legal reserve of a UG']));
        expect(FormTestingUtilities.findLabelledCombobox(dialog, 'Legal reserve')).toBeDefined();
    });

    test('offers the entries of the fiscal year it changes for a value naming one, and sends the one chosen', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({ ...FISCAL_YEAR_REQUIREMENTS_2026, conformanceForms: [...FISCAL_YEAR_REQUIREMENTS_2026.conformanceForms, ENTRY_CONFORMANCE_FORM] })
            },
            [`GET ${BOOKKEEPING_BASE_URL}/entries`]: { status: 200, body: toJson(ENTRY_PAGE_2026) }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);

        await BookkeepingTestingUtilities.choose(
            fixture,
            FormTestingUtilities.findLabelledCombobox(dialog, 'Entry of the waiver'),
            'Entry 4 · 03/10/2026 · Invoice RE-2026-0001 to Example Ltd.'
        );
        // which the fiscal year needs as well
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees'), '2.5');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);
        const patch: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}` });

        expect(patch.request.body).toMatchObject({ conformanceValues: { 'claim-waivers': { waivedEntryId: ENTRY_IDS.invoice } } });
    });

    test('offers the entries of the fiscal year in each row of a list, and sends the rows', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({ ...FISCAL_YEAR_REQUIREMENTS_2026, conformanceForms: [...FISCAL_YEAR_REQUIREMENTS_2026.conformanceForms, WAIVER_CONFORMANCE_FORM] })
            },
            [`GET ${BOOKKEEPING_BASE_URL}/entries`]: { status: 200, body: toJson(ENTRY_PAGE_2026) }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);

        FormTestingUtilities.click(dialog, 'Add a waiver');
        await BookkeepingTestingUtilities.settle(fixture, answers);
        await BookkeepingTestingUtilities.render(fixture);
        await BookkeepingTestingUtilities.choose(
            fixture,
            FormTestingUtilities.findLabelledCombobox(dialog, 'Entry of the waiver'),
            'Entry 4 · 03/10/2026 · Invoice RE-2026-0001 to Example Ltd.'
        );
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Worth of the claim'), '4000');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees'), '2.5');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);
        const patch: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}` });

        expect(patch.request.body).toMatchObject({ conformanceValues: { kstg: { claimWaivers: [{ entryId: ENTRY_IDS.invoice, worth: 4000 }] } } });
    });

    test('offers the entries of every fiscal year where the form asks for it, loaded once for all rows', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({ ...FISCAL_YEAR_REQUIREMENTS_2026, conformanceForms: [...FISCAL_YEAR_REQUIREMENTS_2026.conformanceForms, PERFORMANCE_CONFORMANCE_FORM] })
            },
            [`GET ${BOOKKEEPING_BASE_URL}/entries`]: { status: 200, body: toJson(ENTRY_PAGE_2026) }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);

        const requests: TestRequest[] = [];
        for (let row: number = 1; row <= 2; row++) {
            FormTestingUtilities.click(dialog, 'Add a service');
            requests.push(...await BookkeepingTestingUtilities.settle(fixture, answers));
            await BookkeepingTestingUtilities.render(fixture);
        }
        const loaded: TestRequest[] = requests.filter(({ request }) => request.url === `${BOOKKEEPING_BASE_URL}/entries`);
        expect(loaded.map(({ request }) => request.params.toString())).toEqual(['page=1&limit=100&order=DESC']);
        expect([...dialog.querySelectorAll('ngx-bookkeeping-journal-entry-field')]).toHaveLength(2);

        await BookkeepingTestingUtilities.choose(
            fixture,
            FormTestingUtilities.findLabelledCombobox(dialog, 'Entry'),
            'Entry 4 · 03/10/2026 · Invoice RE-2026-0001 to Example Ltd.'
        );
    });

    test('keeps what the api carries over about an entry of another fiscal year in the one it adds', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const performances: HgbPerformanceModel[] = [{ entryId: ENTRY_IDS.invoice, kind: 'CONTINUOUS', performedAmount: 40 }];
        const proposal: BookkeepingFiscalYearProposalModel = {
            ...FISCAL_YEAR_PROPOSAL_2027,
            conformanceForms: [...FISCAL_YEAR_PROPOSAL_2027.conformanceForms, PERFORMANCE_CONFORMANCE_FORM],
            conformanceValues: { ...FISCAL_YEAR_PROPOSAL_2027.conformanceValues, 'hgb-accruals': { performances } }
        };
        const entries: Record<string, FakeAnswer> = { [`GET ${BOOKKEEPING_BASE_URL}/entries`]: { status: 200, body: toJson(ENTRY_PAGE_2026) } };
        const dialog: HTMLDialogElement = await openCreation(fixture, root, proposal, entries);
        await goOn(fixture, dialog, proposal, entries);

        expect(FormTestingUtilities.findLabelledCombobox(dialog, 'Entry')?.value).toBe('Entry 4 · 03/10/2026 · Invoice RE-2026-0001 to Example Ltd.');

        await goOn(fixture, dialog, proposal, entries);
        FormTestingUtilities.click(dialog, 'Add a fiscal year');
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years` });
        expect(request.request.body).toMatchObject({ conformanceValues: { 'hgb-accruals': { performances } } });
    });

    test('leaves a value naming an entry out of a fiscal year it adds, which has none, neither sent nor required, and a form left without values', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const waivedEntry: string = 'conformanceValues.claim-waivers.waivedEntryId';
        const proposal: BookkeepingFiscalYearProposalModel = {
            ...FISCAL_YEAR_PROPOSAL_2027,
            conformanceForms: [...FISCAL_YEAR_PROPOSAL_2027.conformanceForms, ENTRY_CONFORMANCE_FORM],
            // an entry of the year before, as an api might propose it, and a requirement of it nobody could meet
            conformanceValues: { ...FISCAL_YEAR_PROPOSAL_2027.conformanceValues, 'claim-waivers': { waivedEntryId: ENTRY_IDS.invoice } },
            // eslint-disable-next-line typescript/no-deprecated -- zibri-contract 3.x requires the deprecated `fields` beside `paths`
            requirements: [...FISCAL_YEAR_PROPOSAL_2027.requirements, { paths: [waivedEntry], fields: ['waivedEntryId'] }]
        };
        const dialog: HTMLDialogElement = await openCreation(fixture, root, proposal);
        await goOn(fixture, dialog, proposal);

        expect(FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees')).toBeDefined();
        expect(FormTestingUtilities.findLabelledCombobox(dialog, 'Entry of the waiver')).toBeUndefined();
        const legends: string[] = [...dialog.querySelectorAll('legend')].map(legend => BookkeepingTestingUtilities.getText(legend));
        expect(legends).toContain('hgb-corporation');
        expect(legends).not.toContain('claim-waivers');

        await goOn(fixture, dialog, proposal);
        FormTestingUtilities.click(dialog, 'Add a fiscal year');
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years` });
        expect(request.request.body).toEqual(expect.objectContaining({ conformanceValues: { 'hgb-corporation': { averageEmployees: 2 }, 'claim-waivers': {} } }));
    });

    test('shows only the posting rules that apply to the fiscal year it changes', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({
                    ...FISCAL_YEAR_REQUIREMENTS_2026,
                    postingRuleFields: FISCAL_YEAR_REQUIREMENTS_2026.postingRuleFields.filter(field => field !== 'inputTaxAccounts')
                })
            }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);

        expect(findAddButton(dialog, 'Output tax')).toBeDefined();
        expect(findAddButton(dialog, 'Input tax')).toBeUndefined();
    });

    test('sets and clears the accounts of the register of the fixed assets where the api offers them', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [POSTING_RULE_SETS_PATH]: {
                status: 200,
                body: toJson([{
                    ...POSTING_RULE_SET_2026,
                    rules: { ...POSTING_RULES, depreciationAccountId: ACCOUNT_IDS.rent, fixedAssetDisposalAccountId: ACCOUNT_IDS.rent }
                }])
            },
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({
                    ...FISCAL_YEAR_REQUIREMENTS_2026,
                    postingRuleFields: [
                        ...FISCAL_YEAR_REQUIREMENTS_2026.postingRuleFields,
                        'depreciationAccountId',
                        'fixedAssetDisposalAccountId',
                        'fixedAssetWriteDownAccountId'
                    ]
                })
            }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);
        const disposal: HTMLInputElement | undefined = FormTestingUtilities.findLabelledCombobox(dialog, 'Book value of fixed assets disposed of');
        expect(disposal?.value).not.toBe('');
        expect(FormTestingUtilities.findLabelledCombobox(dialog, 'Write-ups of fixed assets')).toBeUndefined();

        await BookkeepingTestingUtilities.choose(
            fixture,
            FormTestingUtilities.findLabelledCombobox(dialog, 'Write-downs of fixed assets'),
            '1360 Money in transit'
        );
        await BookkeepingTestingUtilities.choose(fixture, disposal, '');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees'), '2.5');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);

        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        controller.expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}` })
            .flush(toJson({ ...FISCAL_YEAR_2026, conformanceValues: { 'hgb-corporation': { averageEmployees: 2.5 } } }));
        await BookkeepingTestingUtilities.render(fixture);
        const put: TestRequest = controller
            .expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/posting-rule-sets/${POSTING_RULE_SET_2026.id}` });
        expect(put.request.body).toEqual({
            ...POSTING_RULES,
            purchaseAccounts: [],
            depreciationAccountId: ACCOUNT_IDS.rent,
            // eslint-disable-next-line unicorn/no-null -- the api takes null for an account the rules no longer have
            fixedAssetDisposalAccountId: null,
            fixedAssetWriteDownAccountId: ACCOUNT_IDS.transit
        });
    });

    test('shows, changes and sends the accounts of the gains and losses from exchange rates', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [POSTING_RULE_SETS_PATH]: {
                status: 200,
                body: toJson([{ ...POSTING_RULE_SET_2026, rules: { ...POSTING_RULES, exchangeLossAccountId: ACCOUNT_IDS.rent } }])
            },
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({
                    ...FISCAL_YEAR_REQUIREMENTS_2026,
                    postingRuleFields: [...FISCAL_YEAR_REQUIREMENTS_2026.postingRuleFields, 'exchangeLossAccountId', 'exchangeGainAccountId']
                })
            }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);
        expect(FormTestingUtilities.findLabelledCombobox(dialog, 'Losses from exchange rates')?.value).toBe('4210 Rent');
        await BookkeepingTestingUtilities.choose(
            fixture,
            FormTestingUtilities.findLabelledCombobox(dialog, 'Gains from exchange rates'),
            '8400 Revenue 19 %'
        );
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees'), '2.5');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);

        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        controller.expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}` })
            .flush(toJson({ ...FISCAL_YEAR_2026, conformanceValues: { 'hgb-corporation': { averageEmployees: 2.5 } } }));
        await BookkeepingTestingUtilities.render(fixture);
        const put: TestRequest = controller
            .expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/posting-rule-sets/${POSTING_RULE_SET_2026.id}` });
        expect(put.request.body).toEqual({
            ...POSTING_RULES,
            purchaseAccounts: [],
            exchangeLossAccountId: ACCOUNT_IDS.rent,
            exchangeGainAccountId: ACCOUNT_IDS.revenue
        });
    });

    test('changes, adds and sends the accounts of the fixed assets of some asset accounts', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        /* eslint-disable unicorn/no-null -- the api answers and takes null for an account a rule doesn't set */
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [POSTING_RULE_SETS_PATH]: {
                status: 200,
                body: toJson([{
                    ...POSTING_RULE_SET_2026,
                    rules: {
                        ...POSTING_RULES,
                        fixedAssetAccounts: [{
                            accountIds: [ACCOUNT_IDS.transit],
                            depreciationAccountId: ACCOUNT_IDS.rent,
                            writeDownAccountId: null,
                            writeUpAccountId: null
                        }]
                    }
                }])
            },
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({
                    ...FISCAL_YEAR_REQUIREMENTS_2026,
                    postingRuleFields: [...FISCAL_YEAR_REQUIREMENTS_2026.postingRuleFields, 'fixedAssetAccounts']
                })
            }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);
        const getRules: () => HTMLElement[] = () => [...dialog.querySelectorAll<HTMLElement>('[data-entity-form-key] > fieldset')]
            .filter(rule => rule.querySelector('legend')?.textContent.trim().startsWith('Fixed assets by asset account'));
        expect(getRules()).toHaveLength(1);
        expect(BookkeepingTestingUtilities.getText(getRules()[0])).toContain('1360 Money in transit');
        await BookkeepingTestingUtilities.choose(
            fixture,
            FormTestingUtilities.findLabelledCombobox(getRules()[0], 'Write-ups'),
            '8400 Revenue 19 %'
        );

        findAddButton(dialog, 'Fixed assets by asset account')?.click();
        await BookkeepingTestingUtilities.settle(fixture, answers);
        const assetAccounts: HTMLInputElement | undefined = FormTestingUtilities.findLabelledCombobox(getRules()[1], 'Asset accounts');
        // only the asset accounts are offered, no expense
        await expect(BookkeepingTestingUtilities.choose(fixture, assetAccounts, '4210 Rent')).rejects.toThrow('There is no option');
        await BookkeepingTestingUtilities.choose(fixture, assetAccounts, '1400 Receivables');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees'), '2.5');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);

        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        controller.expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}` })
            .flush(toJson({ ...FISCAL_YEAR_2026, conformanceValues: { 'hgb-corporation': { averageEmployees: 2.5 } } }));
        await BookkeepingTestingUtilities.render(fixture);
        const put: TestRequest = controller
            .expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/posting-rule-sets/${POSTING_RULE_SET_2026.id}` });
        expect(put.request.body).toEqual({
            ...POSTING_RULES,
            purchaseAccounts: [],
            fixedAssetAccounts: [
                {
                    accountIds: [ACCOUNT_IDS.transit],
                    depreciationAccountId: ACCOUNT_IDS.rent,
                    writeDownAccountId: null,
                    writeUpAccountId: ACCOUNT_IDS.revenue
                },
                { accountIds: [ACCOUNT_IDS.receivables], depreciationAccountId: null, writeDownAccountId: null, writeUpAccountId: null }
            ]
        });
        /* eslint-enable unicorn/no-null */
    });

    test('shows, changes and sends the accounts of VAT that isn\'t due yet and of VAT settled with the tax office', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [POSTING_RULE_SETS_PATH]: {
                status: 200,
                body: toJson([{
                    ...POSTING_RULE_SET_2026,
                    rules: { ...POSTING_RULES, outputTaxNotDueAccounts: [{ rate: 19, accountId: ACCOUNT_IDS.outputTax }] }
                }])
            },
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: {
                status: 200,
                body: toJson({
                    ...FISCAL_YEAR_REQUIREMENTS_2026,
                    postingRuleFields: [
                        ...FISCAL_YEAR_REQUIREMENTS_2026.postingRuleFields,
                        'outputTaxNotDueAccounts',
                        'inputTaxNotDueAccounts',
                        'vatSettlementAccountIds'
                    ]
                })
            }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);
        const findRules: (legend: string) => HTMLElement[] = legend => [...dialog.querySelectorAll<HTMLElement>('[data-entity-form-key] > fieldset')]
            .filter(rule => rule.querySelector('legend')?.textContent.trim() === legend);
        expect(BookkeepingTestingUtilities.getText(findRules('Output tax not owed yet 1')[0])).toContain('1776 Output tax 19 %');
        // a new rule is at 19 %
        findAddButton(dialog, 'Input tax not deducted yet')?.click();
        await BookkeepingTestingUtilities.settle(fixture, answers);
        await BookkeepingTestingUtilities.choose(
            fixture,
            FormTestingUtilities.findLabelledCombobox(findRules('Input tax not deducted yet 1')[0], 'Account'),
            '1360 Money in transit'
        );
        const settlement: HTMLInputElement | undefined = FormTestingUtilities.findLabelledCombobox(dialog, 'VAT settled with the tax office');
        await BookkeepingTestingUtilities.choose(fixture, settlement, '1360 Money in transit');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees'), '2.5');
        FormTestingUtilities.click(dialog, 'Save');
        await BookkeepingTestingUtilities.render(fixture);

        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        controller.expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}` })
            .flush(toJson({ ...FISCAL_YEAR_2026, conformanceValues: { 'hgb-corporation': { averageEmployees: 2.5 } } }));
        await BookkeepingTestingUtilities.render(fixture);
        const put: TestRequest = controller
            .expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/posting-rule-sets/${POSTING_RULE_SET_2026.id}` });
        expect(put.request.body).toEqual({
            ...POSTING_RULES,
            purchaseAccounts: [],
            outputTaxNotDueAccounts: [{ rate: 19, accountId: ACCOUNT_IDS.outputTax }],
            inputTaxNotDueAccounts: [{ rate: 19, accountId: ACCOUNT_IDS.transit }],
            vatSettlementAccountIds: [ACCOUNT_IDS.transit]
        });
    });

    test('names the revenue account of only one kind of what is sold without VAT', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(),
            [POSTING_RULE_SETS_PATH]: {
                status: 200,
                body: toJson([{
                    ...POSTING_RULE_SET_2026,
                    rules: {
                        ...POSTING_RULES,
                        revenueAccounts: [
                            ...POSTING_RULES.revenueAccounts,
                            { categoryCode: 'AE', rate: 0, accountId: ACCOUNT_IDS.revenue, saleKind: 'SERVICE_TO_EU' },
                            { categoryCode: 'O', rate: 0, accountId: ACCOUNT_IDS.revenue, saleKind: 'OUTSIDE_EU' }
                        ]
                    }
                }])
            }
        };
        const [fixture, root] = await render(HostComponent, answers);
        const dialog: HTMLDialogElement = await openEdit(fixture, root, answers);
        const findRule: (position: number) => HTMLElement = position => {
            const rule: HTMLElement | undefined = [...dialog.querySelectorAll<HTMLElement>('[data-entity-form-key] > fieldset')]
                .find(({ children }) => children[0]?.textContent.trim() === `Revenue ${position}`);
            if (rule == undefined) {
                throw new Error(`There is no rule ${position}.`);
            }
            return rule;
        };
        const save: () => Promise<PostingRulesModel> = async () => {
            FormTestingUtilities.click(dialog, 'Save');
            const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
                ...answers,
                [`PATCH ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}`]: { status: 200, body: toJson(FISCAL_YEAR_2026) },
                [`PUT ${BOOKKEEPING_BASE_URL}/posting-rule-sets/${POSTING_RULE_SET_2026.id}`]: { status: 409, body: toJson(REFUSAL) }
            });
            const body: PostingRulesModel | undefined = BookkeepingTestingUtilities
                .findRequest(requests, `posting-rule-sets/${POSTING_RULE_SET_2026.id}`)?.request.body as PostingRulesModel | undefined;
            if (body == undefined) {
                throw new Error('The posting rules were not sent.');
            }
            return body;
        };
        // German VAT has no kind
        expect(BookkeepingTestingUtilities.getText(findRule(1))).not.toContain('Only for');
        expect(BookkeepingTestingUtilities.getText(findRule(2))).toContain('A service for a business in another EU country');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Average number of employees'), '2.5');

        // the kind of the category before is gone with it, as damages and work outside the EU are none of AE
        await BookkeepingTestingUtilities.select(fixture, findRule(3), 'VAT category', 'AE: Reverse charge');
        await BookkeepingTestingUtilities.settle(fixture, answers);
        // all of each rule, as a kind left over would only show there
        expect((await save()).revenueAccounts).toEqual([
            POSTING_RULES.revenueAccounts[0],
            { categoryCode: 'AE', rate: 0, accountId: ACCOUNT_IDS.revenue, saleKind: 'SERVICE_TO_EU' },
            { categoryCode: 'AE', rate: 0, accountId: ACCOUNT_IDS.revenue }
        ]);
        await BookkeepingTestingUtilities.select(fixture, findRule(3), 'Only for', 'Work at a place in another EU country, § 3a (3) UStG');
        await expect(save()).resolves.toMatchObject({ revenueAccounts: [{}, {}, { categoryCode: 'AE', saleKind: 'WORK_IN_EU' }] });
    });

    test('adds and removes the rules of a list', async () => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        configure();
        const [fixture, root] = await render(HostComponent);
        const dialog: HTMLDialogElement = await openEdit(fixture, root);
        // each rule is a group of its fields, named by its list and its position
        const getRuleLegends: () => string[] = () => [...dialog.querySelectorAll('ngx-entity-form-array [data-entity-form-key] > fieldset > legend')]
            .map(legend => legend.textContent.trim());
        expect(getRuleLegends()).toEqual(['Revenue 1', 'Output tax 1']);

        findAddButton(dialog, 'Input tax')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        expect(getRuleLegends()).toEqual(['Revenue 1', 'Output tax 1', 'Input tax 1']);

        [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Remove Revenue 1')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        expect(getRuleLegends()).toEqual(['Output tax 1', 'Input tax 1']);
    });

    test('offers neither adding nor changing to a user who may not manage the fiscal years', async () => {
        configure();
        const [, root] = await render(ReadingHostComponent);

        expect(getRows(root)).toHaveLength(2);
        expect(getButtonTexts(root)).toEqual([]);
    });

    test('says that the books have no fiscal year yet, beside the button that adds the first', async () => {
        configure();
        const [, root] = await render(HostComponent, getAnswers([]));

        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-empty-state'))).toContain('The books have no fiscal year yet.');
        expect(getButtonTexts(root)).toEqual(['Add a fiscal year']);
    });

    test('hands a failure to load the fiscal years to the error handler, and says that they couldn\'t be loaded', async () => {
        configure();
        const [, root] = await render(HostComponent, { ...getAnswers(), [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 503 } });

        expect(errors).toHaveLength(1);
        expect(errors[0]).toBeInstanceOf(HttpErrorResponse);
        // the one of the table, not that the books have none, which steps back for it
        expect(BookkeepingTestingUtilities.getText(root.querySelector('tbody ui-empty-state:last-child'))).toBe('This list couldn\'t be loaded.');
    });
});