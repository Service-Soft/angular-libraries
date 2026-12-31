import { HttpHeaders, HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, inject, signal, Type, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AnnualStatementObligationAction,
    AnnualStatementObligationDialogData,
    BookkeepingDayUtilities,
    provideAnnualStatementObligationActions,
    provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { resolveEBilanzObligationAction } from '@service-soft/ngx-bookkeeping/e-bilanz-action';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BookkeepingObligationAction, BookkeepingObligationModel, FiscalYearClosingResultModel, FiscalYearModel, PostingRuleRevenueAccountModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS,
    BALANCE_SHEET_2026,
    BOOKKEEPING_BASE_URL,
    createVatReturn,
    FISCAL_YEAR_2025,
    FISCAL_YEAR_2026,
    FISCAL_YEAR_IDS,
    FISCAL_YEAR_REQUIREMENTS_2026,
    FISCAL_YEARS,
    INCOME_STATEMENT_2026,
    INVOICE_REVERSAL,
    LEGAL_RESERVE_PROPOSAL,
    POSTING_RULE_SET_2026,
    POSTING_RULES,
    STATEMENT_FORMS_2026,
    toJson } from '../fixtures/bookkeeping.fixtures';
import { FakeEBilanzBackendOptions } from '../fixtures/fake-e-bilanz-backend-options.model';
import { FakeEBilanzBackend } from '../fixtures/fake-e-bilanz-backend.model';
import { AnnualStatementChecksDirective } from './annual-statement-checks.directive';
import { AnnualStatementComponent } from './annual-statement.component';

// a host shows the fiscal year 2026 at first, like a route of its id, and another once its id is set.
abstract class FiscalYearHost {
    readonly fiscalYearId: WritableSignal<string> = signal(FISCAL_YEAR_IDS.year2026);
}

@Component({
    selector: 'ngx-host',
    template: '<ngx-annual-statement [fiscalYearId]="fiscalYearId()" />',
    imports: [AnnualStatementComponent]
})
class HostComponent extends FiscalYearHost {}

@Component({
    selector: 'ngx-back-link-host',
    template: '<ngx-annual-statement [fiscalYearId]="fiscalYearId()" [backLink]="[\'/annual-statements\']" />',
    imports: [AnnualStatementComponent]
})
class BackLinkHostComponent extends FiscalYearHost {}

@Component({
    selector: 'ngx-checks-host',
    templateUrl: './annual-statement.component.spec.html',
    imports: [AnnualStatementChecksDirective, AnnualStatementComponent]
})
class ChecksHostComponent extends FiscalYearHost {}

// the dialog of an action an app registers, which says what it got.
@Component({
    selector: 'ngx-adoption-dialog',
    template: `<h2>Adoption of {{ data.fiscalYear.id }}</h2>
        <p>{{ data.obligation.description }}</p>
        <button type="button" (click)="dialogRef.close()">Close it</button>`
})
class AdoptionDialogComponent {
    protected readonly data: AnnualStatementObligationDialogData = inject<AnnualStatementObligationDialogData>(DIALOG_DATA);
    protected readonly dialogRef: DialogRef = inject(DialogRef);
}

const PROPOSALS_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/closing-proposals`;

const POSTING_RULE_SETS_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/posting-rule-sets`;

const FISCAL_YEAR_2027: FiscalYearModel = {
    ...FISCAL_YEAR_2026,
    id: '2f8e6d5c-4b32-4031-8c7b-9e5f4d2c8b63',
    start: new Date('2027-01-01T00:00:00.000Z'),
    end: new Date('2027-12-31T00:00:00.000Z'),
    lastSequence: 1
};

// the fiscal year of today, closed, which the annual statement opens with.
const CLOSED_2026: FiscalYearModel = { ...FISCAL_YEAR_2026, closedAt: new Date('2026-11-02T10:00:00.000Z') };

// a day after 2026 ended, from which on it is closed.
const AFTER_2026: Date = new Date('2027-01-15T12:00:00.000Z');

// a day after 2025 was closed and before the first deadline of what it asks for.
const BEFORE_DEADLINES: Date = new Date('2026-04-05T12:00:00.000Z');

const ADOPTION: BookkeepingObligationModel = {
    conformance: 'hgb-corporation',
    name: 'adoption',
    description: 'Have the shareholders adopt the annual accounts of the fiscal year.',
    dueOn: '2026-11-30T00:00:00.000Z',
    // eslint-disable-next-line unicorn/no-null -- the api answers null for one not done
    fulfilledAt: null,
    manual: true,
    grantedActions: [BookkeepingObligationAction.FULFILL]
};

const ADOPTED: BookkeepingObligationModel = { ...ADOPTION, fulfilledAt: '2026-11-20T00:00:00.000Z' };

// the answer of the api once 2026 is closed, which opens 2027.
const CLOSING_RESULT: FiscalYearClosingResultModel = {
    fiscalYear: { ...FISCAL_YEAR_2026, closedAt: new Date('2027-02-01T10:00:00.000Z') },
    nextFiscalYear: FISCAL_YEAR_2027,
    closingEntry: INVOICE_REVERSAL,
    openingEntry: INVOICE_REVERSAL
};

const ADOPTION_ACTION: AnnualStatementObligationAction = {
    conformance: 'hgb-corporation',
    name: 'adoption',
    label: 'Record the resolution',
    loadDialog: async () => await Promise.resolve(AdoptionDialogComponent)
};

function getAnswers(
    fiscalYears: FiscalYearModel[] = FISCAL_YEARS,
    proposals: unknown[] = [LEGAL_RESERVE_PROPOSAL],
    obligations: BookkeepingObligationModel[] = []
): Record<string, FakeAnswer> {
    const fiscalYearIds: string[] = [FISCAL_YEAR_IDS.year2025, FISCAL_YEAR_IDS.year2026, FISCAL_YEAR_2027.id];
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 200, body: toJson(fiscalYears) },
        ...Object.fromEntries(fiscalYearIds.map(id => [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${id}/closing-proposals`, { status: 200, body: [] }])),
        [PROPOSALS_PATH]: { status: 200, body: toJson(proposals) },
        // the closing before carried its result into the profit carried forward, which is proposed again
        ...Object.fromEntries(fiscalYearIds.map(id => [
            `GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${id}/closing-result-account`,
            { status: 200, body: { resultAccountId: ACCOUNT_IDS.carriedForward } }
        ])),
        // every fiscal year gets the forms of 2026, which only that one shows statements with
        ...Object.fromEntries(fiscalYearIds.map(id => [
            `GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${id}/statement-forms`,
            { status: 200, body: toJson(STATEMENT_FORMS_2026) }
        ])),
        ...Object.fromEntries(fiscalYearIds.map(id => [
            `GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${id}/obligations`,
            { status: 200, body: toJson(obligations) }
        ])),
        // every fiscal year gets what the api requires of 2026, whose forms name the values of the conformances
        ...Object.fromEntries(fiscalYearIds.map(id => [
            `POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${id}/requirements`,
            { status: 200, body: toJson(FISCAL_YEAR_REQUIREMENTS_2026) }
        ])),
        [`GET ${BOOKKEEPING_BASE_URL}/reports/balance-sheet`]: { status: 200, body: toJson(BALANCE_SHEET_2026) },
        [`GET ${BOOKKEEPING_BASE_URL}/reports/income-statement`]: { status: 200, body: toJson(INCOME_STATEMENT_2026) },
        [POSTING_RULE_SETS_PATH]: { status: 200, body: toJson([POSTING_RULE_SET_2026]) }
    };
}

async function render<T extends FiscalYearHost>(
    host: Type<T>,
    answers: Record<string, FakeAnswer> = getAnswers(),
    fiscalYearId: string = FISCAL_YEAR_IDS.year2026
): Promise<[ComponentFixture<T>, HTMLElement]> {
    const fixture: ComponentFixture<T> = TestBed.createComponent(host);
    fixture.componentInstance.fiscalYearId.set(fiscalYearId);
    await BookkeepingTestingUtilities.settle(fixture, answers);
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getSection(root: HTMLElement, selector: string): HTMLElement {
    const section: HTMLElement | null = root.querySelector(selector);
    if (section == undefined) {
        throw new Error(`There is no ${selector}.`);
    }
    return section;
}

// the steps of the annual statement, by the list of its stepper.
function getSteps(root: HTMLElement): HTMLElement[] {
    return [...getSection(root, 'ui-stepper').querySelectorAll<HTMLElement>(':scope > ol > li')];
}

function getCurrentStep(root: HTMLElement): string {
    return BookkeepingTestingUtilities.getText(getSteps(root).find(step => step.getAttribute('aria-current') === 'step'));
}

function getTitle(root: HTMLElement): string {
    return getSection(root, 'ui-heading.text-headline').textContent.trim();
}

// goes on to a later step with the button below each step, as only the steps done are chosen above them.
async function openStep(fixture: ComponentFixture<unknown>, root: HTMLElement, label: string): Promise<void> {
    while (!getCurrentStep(root).includes(label)) {
        if (!await clickNext(fixture, root)) {
            throw new Error(`There is no step "${label}" to go to.`);
        }
    }
}

// clicks the button below the current step that goes on, once, like while the details it saves are still being sent.
async function clickNext(fixture: ComponentFixture<unknown>, root: HTMLElement): Promise<boolean> {
    const step: HTMLElement | undefined = [...getSection(root, 'ui-stepper').querySelectorAll<HTMLElement>('ui-stepper-panel > ui-form')]
        .find(form => form.hidden === false);
    const next: HTMLButtonElement | undefined = [...step?.querySelectorAll<HTMLButtonElement>('button') ?? []]
        .filter(button => button.textContent.trim() === 'Next')
        .at(-1);
    next?.click();
    await BookkeepingTestingUtilities.render(fixture);
    return next != undefined;
}

// goes back to a step done before by its button above the steps.
async function openDoneStep(fixture: ComponentFixture<unknown>, root: HTMLElement, label: string): Promise<void> {
    const button: HTMLButtonElement | undefined = getSteps(root)
        .map(step => step.querySelector('button'))
        .find(candidate => candidate?.textContent.includes(label) === true) ?? undefined;
    if (button == undefined) {
        throw new Error(`There is no step "${label}" done before.`);
    }
    button.click();
    await BookkeepingTestingUtilities.render(fixture);
}

function getButtonTexts(root: HTMLElement): string[] {
    return [...root.querySelectorAll('button')].map(button => button.textContent.trim());
}

async function waitForDialog(): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (opened == undefined) {
            throw new Error('No dialog is open.');
        }
        return opened;
    });
}

// answers the question of a dialog the view asked.
async function answer(fixture: ComponentFixture<unknown>, button: string): Promise<void> {
    FormTestingUtilities.click(await waitForDialog(), button);
    await BookkeepingTestingUtilities.render(fixture);
}

describe('AnnualStatementComponent', () => {
    let removeModalDialogs: () => void;

    afterEach(() => {
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    describe('without the E-Bilanz', () => {
        beforeEach(() => {
            removeModalDialogs = DialogTestingUtilities.addModalDialogs();
            TestBed.configureTestingModule({
                providers: [
                    provideHttpClient(),
                    provideHttpClientTesting(),
                    provideBookkeepingConfig({
                        baseUrl: BOOKKEEPING_BASE_URL,
                        canManageFiscalYears: true,
                        conformances: { 'ug-legal-reserve': 'Legal reserve of a UG' }
                    })
                ]
            });
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        test('shows the open fiscal year of its id at its details, with the steps every annual statement has', async () => {
            const [, root] = await render(HostComponent);

            expect(getTitle(root)).toBe('Annual statement 2026');
            expect(getSteps(root).map(step => BookkeepingTestingUtilities.getText(step)))
                .toEqual([expect.stringContaining('Details'), expect.stringContaining('Balance sheet & income statement'), expect.stringContaining('Closing')]);
            expect(getCurrentStep(root)).toContain('Details');
            // one fiscal year, which the app routes to: no choice of another, and no adding one
            const details: HTMLElement = getSection(root, 'ui-stepper-panel:not([hidden]) ui-form:not([hidden])');
            expect([...details.querySelectorAll('label')].map(label => label.textContent.replace('*', '').trim())).not.toContain('Fiscal year');
            expect(getButtonTexts(root)).not.toContain('Add a fiscal year');
            expect(root.querySelector('a')).toBeNull();
        });

        test('links back to the table of the annual statements with a backLink', async () => {
            TestBed.configureTestingModule({ providers: [provideRouter([])] });
            const [, root] = await render(BackLinkHostComponent);

            const link: HTMLAnchorElement | null = root.querySelector('a');
            expect(link?.textContent.trim()).toBe('All annual statements');
            expect(link?.getAttribute('href')).toBe('/annual-statements');
        });

        test('heads each step once, by its label', async () => {
            const [, root] = await render(HostComponent);

            const headings: string[] = [...getSection(root, 'ui-stepper').querySelectorAll('h1, h2, h3, h4, h5, h6')]
                .map(heading => heading.textContent.trim());
            expect(headings.filter(heading => heading === 'Closing')).toHaveLength(1);
            expect(headings.filter(heading => heading === 'Details')).toHaveLength(1);
            expect(headings).toContain('Export for a tax audit');
        });

        test('opens a fiscal year whose end has passed and that isn\'t closed at its details', async () => {
            // eslint-disable-next-line unicorn/no-null -- the api answers null for an open fiscal year
            const fiscalYears: FiscalYearModel[] = [{ ...FISCAL_YEAR_2025, closedAt: null }, FISCAL_YEAR_2026];
            const [, root] = await render(HostComponent, getAnswers(fiscalYears), FISCAL_YEAR_IDS.year2025);

            expect(getTitle(root)).toBe('Annual statement 2025');
            expect(getCurrentStep(root)).toContain('Details');
        });

        test('shows a closed fiscal year as it was closed with, at what the api asks of it, and another at its first step not done once its id changes', async () => {
            vi.useFakeTimers({ now: BEFORE_DEADLINES, toFake: ['Date'] });
            const answers: Record<string, FakeAnswer> = getAnswers(FISCAL_YEARS, [LEGAL_RESERVE_PROPOSAL], [{ ...ADOPTION, grantedActions: [] }]);
            const [fixture, root] = await render(HostComponent, answers, FISCAL_YEAR_IDS.year2025);

            expect(getTitle(root)).toBe('Annual statement 2025');
            expect(getSteps(root)).toHaveLength(4);
            expect(getCurrentStep(root)).toContain('Obligations');
            // what is recorded by hand is still open, and only marked where the api grants the user fulfill on it
            const obligation: HTMLElement = getSection(root, 'ngx-obligation');
            expect(BookkeepingTestingUtilities.getText(obligation))
                .toBe('Have the shareholders adopt the annual accounts of the fiscal year. Open Due on 11/30/2026');
            expect(obligation.querySelector('button')).toBeNull();

            await openDoneStep(fixture, root, 'Details');
            expect(BookkeepingTestingUtilities.getText(root.querySelector('ngx-fiscal-year-details ui-data-list'))).toBe(
                'Average number of employees 1 Before this fiscal year Founded in this fiscal year '
                + 'Note below the balance sheet Haftungsverhältnisse nach § 268 Abs. 7 HGB bestehen nicht.'
            );
            expect(root.querySelector('ngx-fiscal-year-details ngx-entity-form')).toBeNull();
            expect(BookkeepingTestingUtilities.getText(root.querySelector('ngx-fiscal-year-closing'))).toContain('The fiscal year was closed on 02/15/2026.');

            fixture.componentInstance.fiscalYearId.set(FISCAL_YEAR_IDS.year2026);
            await BookkeepingTestingUtilities.settle(fixture, answers);
            expect(getTitle(root)).toBe('Annual statement 2026');
            expect(getCurrentStep(root)).toContain('Details');
        });

        test('says an obligation with a document to download can\'t be done here while the app registers no action for it', async () => {
            const disclosure: BookkeepingObligationModel = { ...ADOPTION, name: 'disclosure', documentForms: ['deposit'], documentIssuedAt: undefined };
            const [, root] = await render(HostComponent, getAnswers(FISCAL_YEARS, [LEGAL_RESERVE_PROPOSAL], [disclosure]), FISCAL_YEAR_IDS.year2025);

            const obligation: HTMLElement = getSection(root, 'ngx-obligation');
            expect(BookkeepingTestingUtilities.getText(obligation)).toContain('This can\'t be done here, as the app doesn\'t offer it yet.');
            expect(obligation.querySelector('input')).toBeNull();
        });

        test('opens a closed fiscal year at its obligations while one is open', async () => {
            const [, root] = await render(HostComponent, getAnswers([FISCAL_YEAR_2025, CLOSED_2026], [], [ADOPTION]));

            expect(getTitle(root)).toBe('Annual statement 2026');
            expect(getSteps(root)).toHaveLength(4);
            expect(getCurrentStep(root)).toContain('Obligations');
        });

        test('closes the steps of a fiscal year whose obligation is open by "Close", saying that not everything is done', async () => {
            const [fixture, root] = await render(HostComponent, getAnswers([FISCAL_YEAR_2025, CLOSED_2026], [], [ADOPTION]));

            expect(getButtonTexts(root)).toContain('Close');
            expect(getButtonTexts(root)).not.toContain('Finish');
            [...root.querySelectorAll('button')].find(button => button.textContent.trim() === 'Close')?.click();
            await BookkeepingTestingUtilities.render(fixture);

            const text: string = BookkeepingTestingUtilities.getText(getSection(root, 'section'));
            expect(text).toContain('The fiscal year is closed, but not every obligation of it is done yet.');
            expect(text).not.toContain('Every step of the annual statement of this fiscal year is done.');
        });

        test('opens a closed fiscal year whose every obligation is done after its last step', async () => {
            const [, root] = await render(HostComponent, getAnswers([FISCAL_YEAR_2025, CLOSED_2026], [], [ADOPTED]));

            expect(getSteps(root)).toHaveLength(4);
            expect(getCurrentStep(root)).toBe('');
            expect(BookkeepingTestingUtilities.getText(getSection(root, 'section'))).toContain('Every step of the annual statement of this fiscal year is done.');
        });

        test('has no step of the obligations for a closed fiscal year the api asks nothing of, which is done', async () => {
            const [, root] = await render(HostComponent, getAnswers([FISCAL_YEAR_2025, CLOSED_2026], []));

            expect(getSteps(root)).toHaveLength(3);
            expect(getCurrentStep(root)).toBe('');
            expect(BookkeepingTestingUtilities.getText(getSection(root, 'section'))).toContain('Every step of the annual statement of this fiscal year is done.');
        });

        test('opens the dialog of an action the app registers in place of marking the obligation, and loads the obligations again once it closed', async () => {
            TestBed.configureTestingModule({ providers: [provideAnnualStatementObligationActions(ADOPTION_ACTION)] });
            const fiscalYears: FiscalYearModel[] = [FISCAL_YEAR_2025, CLOSED_2026];
            const [fixture, root] = await render(HostComponent, getAnswers(fiscalYears, [], [ADOPTION]));
            const obligation: HTMLElement = getSection(root, 'ngx-obligation');

            // its button shows in place of the day it was done on and of marking it
            expect(getButtonTexts(obligation)).toEqual(['Record the resolution']);
            expect(obligation.querySelector('input')).toBeNull();
            expect(obligation.querySelector('button')?.getAttribute('aria-label'))
                .toBe('Record the resolution: "Have the shareholders adopt the annual accounts of the fiscal year."');

            FormTestingUtilities.click(obligation, 'Record the resolution');
            const dialog: HTMLDialogElement = await waitForDialog();
            await BookkeepingTestingUtilities.render(fixture);
            expect(BookkeepingTestingUtilities.getText(dialog))
                .toBe(`Adoption of ${FISCAL_YEAR_IDS.year2026} Have the shareholders adopt the annual accounts of the fiscal year. Close it`);

            FormTestingUtilities.click(dialog, 'Close it');
            const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(fiscalYears, [], [ADOPTED]));

            expect(BookkeepingTestingUtilities.findRequest(requests, `fiscal-years/${FISCAL_YEAR_IDS.year2026}/obligations`)).toBeDefined();
            expect(BookkeepingTestingUtilities.getText(obligation)).toContain('Done Due on 11/30/2026 Done on 11/20/2026');
            // an action without a label once done has no button then
            expect(getButtonTexts(obligation)).toEqual([]);
            expect(getCurrentStep(root)).toContain('Obligations');
        });

        test('shows what the app checks before closing with the fiscal year that shows', async () => {
            const [fixture, root] = await render(ChecksHostComponent);
            expect(root.querySelector('[data-checks]')?.textContent).toBe('Bank matched until 2026-12-31T00:00:00.000Z');

            fixture.componentInstance.fiscalYearId.set(FISCAL_YEAR_IDS.year2025);
            await BookkeepingTestingUtilities.settle(fixture, getAnswers());
            await openDoneStep(fixture, root, 'Details');

            expect(root.querySelector('[data-checks]')?.textContent).toBe('Bank matched until 2025-12-31T00:00:00.000Z');
        });

        test('shows the balance sheet and the income statement of the fiscal year in tabs, without a choice of their own', async () => {
            const [fixture, root] = await render(HostComponent);

            await openStep(fixture, root, 'Balance sheet & income statement');
            await BookkeepingTestingUtilities.settle(fixture, getAnswers());

            expect([...root.querySelectorAll('[role="tab"]')].map(tab => tab.textContent.trim())).toEqual(['Balance sheet', 'Income statement']);
            const statements: HTMLElement[] = [...root.querySelectorAll<HTMLElement>('ngx-statement')];
            expect(statements).toHaveLength(2);
            for (const statement of statements) {
                expect([...statement.querySelectorAll('label')].map(label => label.textContent.trim())).not.toContain('Fiscal year');
            }
        });

        test('says why the api refused the statements, like a fiscal year without its average number of employees', async () => {
            const message: string = 'The fiscal year from 2025-01-01 to 2025-12-31 needs its averageEmployees.';
            const answers: Record<string, FakeAnswer> = {
                ...getAnswers(),
                [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms`]: {
                    status: 409,
                    body: { status: 409, name: 'ConflictError', message, paragraphs: [message] }
                }
            };
            const [fixture, root] = await render(HostComponent, answers);

            await openStep(fixture, root, 'Balance sheet & income statement');
            await BookkeepingTestingUtilities.settle(fixture, answers);

            const alerts: string[] = [...root.querySelectorAll('ngx-statement [role="alert"]')].map(alert => alert.textContent.trim());
            expect(alerts).toEqual([message, message]);
        });

        test('offers no closing before the fiscal year ended, saying from when on it is closed, and proposes no entry yet', async () => {
            vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00.000Z'), toFake: ['Date'] });
            const [fixture, root] = await render(HostComponent);
            await openStep(fixture, root, 'Closing');
            const closing: HTMLElement = getSection(root, 'ngx-fiscal-year-closing');

            expect(BookkeepingTestingUtilities.getText(closing)).toBe(
                'The fiscal year hasn\'t ended yet. It is closed from 01/01/2027 on, once its last day and what falls into it, '
                + 'like the depreciation of its last month, are posted.'
            );
            expect(closing.querySelector('ngx-closing-proposal')).toBeNull();
            expect(getButtonTexts(root)).not.toContain('Close fiscal year');
        });

        test('posts a proposed entry after confirming it, and proposes it no more', async () => {
            vi.useFakeTimers({ now: AFTER_2026, toFake: ['Date'] });
            const [fixture, root] = await render(HostComponent);
            await openStep(fixture, root, 'Closing');
            const closing: HTMLElement = getSection(root, 'ngx-fiscal-year-closing');
            expect(BookkeepingTestingUtilities.getText(closing.querySelector('ngx-closing-proposal'))).toBe(
                'Allocation to the legal reserve § 5a (3) GmbHG Proposed by Legal reserve of a UG · 12/31/2026 Post '
                + 'Account Debit Credit 2496 Allocation to the legal reserve €250.00 2930 Legal reserve €250.00'
            );

            closing.querySelector<HTMLButtonElement>('ngx-closing-proposal button')?.click();
            await answer(fixture, 'Post');
            const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries` });
            expect(toJson(request.request.body)).toEqual(toJson(LEGAL_RESERVE_PROPOSAL.entry));
            request.flush(toJson(INVOICE_REVERSAL));
            await BookkeepingTestingUtilities.settle(fixture, getAnswers(FISCAL_YEARS, []));

            expect(closing.querySelector('p[role="status"]')?.textContent.trim()).toBe('The proposed entry was posted as entry 5.');
            expect(BookkeepingTestingUtilities.getText(closing)).toContain('No entry is proposed before closing.');
        });

        test('closes the fiscal year into the result account the api proposes by the button of the step, after confirming it, and finishes without obligations', async () => {
            vi.useFakeTimers({ now: AFTER_2026, toFake: ['Date'] });
            const [fixture, root] = await render(HostComponent);
            await openStep(fixture, root, 'Closing');
            const closing: HTMLElement = getSection(root, 'ngx-fiscal-year-closing');
            expect(BookkeepingTestingUtilities.getText(closing.querySelector('ui-input-select'))).toContain('2970 Profit carried forward');
            // the stepper has the one button that closes the year, in place of finishing
            expect(getButtonTexts(root)).not.toContain('Finish');
            expect(closing.querySelector('button[type="submit"]')).toBeNull();

            FormTestingUtilities.click(root, 'Close fiscal year');
            await answer(fixture, 'Close fiscal year');
            const request: TestRequest = TestBed.inject(HttpTestingController)
                .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/closing` });
            expect(request.request.body).toEqual({ resultAccountId: ACCOUNT_IDS.carriedForward });
            request.flush(toJson(CLOSING_RESULT));
            await BookkeepingTestingUtilities.settle(fixture, getAnswers());

            expect(closing.querySelector('p[role="status"]')?.textContent.trim())
                .toBe('The fiscal year 2026 was closed, and the fiscal year 2027 opened with its balances.');
            expect(closing.querySelector('ui-input-select')).toBeNull();
            expect(getTitle(root)).toBe('Annual statement 2026');
            expect(BookkeepingTestingUtilities.getText(getSection(root, 'section'))).toContain('Every step of the annual statement of this fiscal year is done.');
        });

        test('shows the obligations an open fiscal year will have before it is closed, and goes on to them once it is', async () => {
            vi.useFakeTimers({ now: AFTER_2026, toFake: ['Date'] });
            const answers: Record<string, FakeAnswer> = getAnswers(FISCAL_YEARS, [LEGAL_RESERVE_PROPOSAL], [ADOPTION]);
            const [fixture, root] = await render(HostComponent, answers);
            const stepTexts: string[] = getSteps(root).map(step => BookkeepingTestingUtilities.getText(step));
            expect(stepTexts.join(' ')).toContain('Obligations');
            // read-only before the closing, as nothing is recorded before it, though the api grants fulfill, and the step
            // leads back to the closing
            const panel: HTMLElement | undefined = getSection(root, 'ngx-obligation').closest('ui-form') ?? undefined;
            expect(BookkeepingTestingUtilities.getText(panel)).toContain('The fiscal year will be asked for this once it is closed.');
            expect(getSection(root, 'ngx-obligation').querySelectorAll('button')).toHaveLength(0);
            expect([...panel?.querySelectorAll('button[type="submit"]') ?? []].map(button => button.textContent.trim())).toEqual(['To the closing']);
            await openStep(fixture, root, 'Closing');

            FormTestingUtilities.click(root, 'Close fiscal year');
            await answer(fixture, 'Close fiscal year');
            TestBed.inject(HttpTestingController)
                .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/closing` })
                .flush(toJson(CLOSING_RESULT));
            await BookkeepingTestingUtilities.settle(fixture, answers);

            expect(getCurrentStep(root)).toContain('Obligations');
            expect(BookkeepingTestingUtilities.getText(panel)).not.toContain('The fiscal year will be asked for this once it is closed.');
        });

        test('folds what is due during the year below the others, which is done while the fiscal year is open', async () => {
            vi.useFakeTimers({ now: BEFORE_DEADLINES, toFake: ['Date'] });
            const january: BookkeepingObligationModel = createVatReturn(2026, 1, '95', true);
            const march: BookkeepingObligationModel = createVatReturn(2026, 3, '171');
            const answers: Record<string, FakeAnswer> = getAnswers(FISCAL_YEARS, [LEGAL_RESERVE_PROPOSAL], [ADOPTION, january, march]);
            const [fixture, root] = await render(HostComponent, answers);

            const periods: HTMLElement = getSection(root, 'ngx-annual-statement-obligations ui-details');
            expect(BookkeepingTestingUtilities.getText(periods.querySelector('summary'))).toBe('Due during the year: 1 of 2 open');
            expect(periods.querySelectorAll('ngx-obligation')).toHaveLength(2);
            expect(root.querySelectorAll('ngx-obligation')).toHaveLength(3);

            FormTestingUtilities.click(periods, 'Mark as done');
            const filed: BookkeepingObligationModel = { ...march, fulfilledAt: '2026-04-05T00:00:00.000Z' };
            const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
                ...getAnswers(FISCAL_YEARS, [LEGAL_RESERVE_PROPOSAL], [ADOPTION, january, filed]),
                [`PUT ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/obligations/ustg/${march.name}/fulfillment`]: {
                    status: 200,
                    body: toJson(filed)
                }
            });

            expect(requests.find(({ request }) => request.method === 'PUT')?.request.body)
                .toEqual({ fulfilledAt: new Date('2026-04-05T00:00:00.000Z'), amount: '171.00' });
            // the amount filed changes what the later returns come to
            expect(BookkeepingTestingUtilities.findRequest(requests, `fiscal-years/${FISCAL_YEAR_IDS.year2026}/obligations`)).toBeDefined();
            expect(BookkeepingTestingUtilities.getText(periods.querySelector('summary'))).toBe('Due during the year: 0 of 2 open');
        });

        test('says when the books have no fiscal year of its id', async () => {
            const [, root] = await render(HostComponent, getAnswers(), FISCAL_YEAR_2027.id);

            // the alerts are always there, empty while they have nothing to say
            const alerts: string[] = [...root.querySelectorAll('[role="alert"]')].map(alert => BookkeepingTestingUtilities.getText(alert));
            expect(alerts.filter(text => text !== '')).toEqual(['The books have no such fiscal year.']);
            expect(root.querySelector('ui-stepper')).toBeNull();
        });

        test('shows the details and the posting rules of an open fiscal year without changing them, which the fiscal years do', async () => {
            const [, root] = await render(HostComponent);

            expect(getTitle(root)).toBe('Annual statement 2026');
            expect(getButtonTexts(root)).not.toContain('Save');
            expect(root.querySelector('ngx-fiscal-year-details ui-input-number')).toBeNull();
            const rules: HTMLElement = getSection(root, 'ngx-fiscal-year-posting-rules');
            expect(rules.querySelector('input')).toBeNull();
            expect(BookkeepingTestingUtilities.getText(rules)).toContain('Receivables 1400 Receivables');
        });

        test('shows the accounts of the fixed assets of some asset accounts, those a rule sets', async () => {
            const [, root] = await render(HostComponent, {
                ...getAnswers(),
                [`GET ${BOOKKEEPING_BASE_URL}/posting-rule-sets`]: {
                    status: 200,
                    body: toJson([{
                        ...POSTING_RULE_SET_2026,
                        rules: {
                            ...POSTING_RULES,
                            fixedAssetAccounts: [{
                                accountIds: [ACCOUNT_IDS.transit, ACCOUNT_IDS.bank],
                                depreciationAccountId: ACCOUNT_IDS.rent,
                                writeUpAccountId: ACCOUNT_IDS.revenue
                            }]
                        }
                    }])
                }
            });

            expect(BookkeepingTestingUtilities.getText(getSection(root, 'ngx-fiscal-year-posting-rules'))).toContain(
                'Fixed assets by asset account 1360 Money in transit, 1200 Bank: Depreciation 4210 Rent, Write-ups 8400 Revenue 19 %'
            );
        });

        test('shows what a revenue account of something sold without VAT is only for', async () => {
            const revenueAccounts: PostingRuleRevenueAccountModel[] = [
                { categoryCode: 'AE', rate: 0, accountId: ACCOUNT_IDS.revenue, saleKind: 'SERVICE_TO_EU' },
                { categoryCode: 'O', rate: 0, accountId: ACCOUNT_IDS.transit }
            ];
            const [, root] = await render(HostComponent, {
                ...getAnswers(),
                [`GET ${BOOKKEEPING_BASE_URL}/posting-rule-sets`]: {
                    status: 200,
                    body: toJson([{ ...POSTING_RULE_SET_2026, rules: { ...POSTING_RULES, revenueAccounts } }])
                }
            });

            expect(BookkeepingTestingUtilities.getText(getSection(root, 'ngx-fiscal-year-posting-rules'))).toContain(
                'AE 0 % (A service for a business in another EU country, § 3a (2) UStG): 8400 Revenue 19 %; O 0 %: 1360 Money in transit'
            );
        });

        test('downloads the export for a tax audit without the documents, under the name the api gives it', async () => {
            // jsdom has no object urls, which saving a file in the browser takes, and doesn't follow links.
            const createObjectUrl: ReturnType<typeof vi.fn> = vi.fn(() => 'blob:export');
            vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: createObjectUrl, revokeObjectURL: vi.fn() }));
            const saved: string[] = [];
            vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function(this: HTMLAnchorElement) {
                saved.push(this.download);
            });
            const [fixture, root] = await render(HostComponent);
            const exportSection: HTMLElement = getSection(root, 'ngx-fiscal-year-export');

            exportSection.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
            await BookkeepingTestingUtilities.render(fixture);
            FormTestingUtilities.click(exportSection, 'Download the export');
            await BookkeepingTestingUtilities.render(fixture);
            const request: TestRequest = TestBed.inject(HttpTestingController)
                .expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/export`);
            expect(request.request.params.toString()).toBe('documents=false');
            request.flush(new Blob(['PK']), { headers: new HttpHeaders({ 'content-disposition': 'attachment; filename="tax-audit-2026.zip"' }) });
            await BookkeepingTestingUtilities.settle(fixture, getAnswers());

            expect(saved).toEqual(['tax-audit-2026.zip']);
            expect(createObjectUrl).toHaveBeenCalledOnce();
            vi.unstubAllGlobals();
            vi.restoreAllMocks();
        });
    });

    describe('with the E-Bilanz', () => {
        let backend: FakeEBilanzBackend;

        async function renderFiled<T extends FiscalYearHost>(
            host: Type<T>,
            options: FakeEBilanzBackendOptions = {},
            withAction: boolean = true
        ): Promise<[ComponentFixture<T>, HTMLElement]> {
            backend = new FakeEBilanzBackend(options);
            TestBed.configureTestingModule({
                providers: [
                    ...BookkeepingTestingUtilities.getEBilanzProviders(backend),
                    ...withAction ? [provideAnnualStatementObligationActions(resolveEBilanzObligationAction)] : []
                ]
            });
            const fixture: ComponentFixture<T> = TestBed.createComponent(host);
            document.body.append(fixture.nativeElement as HTMLElement);
            await BookkeepingTestingUtilities.renderAnswered(fixture);
            return [fixture, fixture.nativeElement as HTMLElement];
        }

        // shows the closed fiscal year 2025, whose annual statement opens at its obligations while one is open.
        async function showObligations<T extends FiscalYearHost>(fixture: ComponentFixture<T>, root: HTMLElement): Promise<void> {
            fixture.componentInstance.fiscalYearId.set(FISCAL_YEAR_IDS.year2025);
            await BookkeepingTestingUtilities.renderAnswered(fixture);
            await openStep(fixture, root, 'Obligations');
            await BookkeepingTestingUtilities.renderAnswered(fixture);
        }

        function findObligation(root: HTMLElement, text: string): HTMLElement {
            const obligation: HTMLElement | undefined = [...root.querySelectorAll<HTMLElement>('ngx-obligation')]
                .find(candidate => candidate.textContent.includes(text));
            if (obligation == undefined) {
                throw new Error(`There is no obligation "${text}".`);
            }
            return obligation;
        }

        function findLastRequest(method: string): HttpRequest<unknown> | undefined {
            return [...backend.requests].reverse().find(request => request.method === method && request.url.includes('/obligations/'));
        }

        // how often the obligations of the fiscal year 2025 were loaded.
        function countObligationLoads(): number {
            return backend.requests
                .filter(request => request.method === 'GET' && request.url.endsWith(`/fiscal-years/${FISCAL_YEAR_IDS.year2025}/obligations`))
                .length;
        }

        // what the E-Bilanz shows of what the user may do on it: filing it, and the certificate where it is sent from.
        function findEBilanzParts(dialog: HTMLDialogElement): string[] {
            return [...dialog.querySelectorAll('ngx-e-bilanz-filing, ngx-e-bilanz-certificate')].map(part => part.localName);
        }

        // opens the E-Bilanz from its obligation, and waits until it loaded in the dialog.
        async function openEBilanz<T>(fixture: ComponentFixture<T>, root: HTMLElement, button: string): Promise<HTMLDialogElement> {
            FormTestingUtilities.click(findObligation(root, 'E-Bilanz'), button);
            const dialog: HTMLDialogElement = await waitForDialog();
            await vi.waitFor(async () => {
                await BookkeepingTestingUtilities.renderAnswered(fixture);
                if (dialog.querySelector('ngx-e-bilanz [role="tablist"]') == undefined) {
                    throw new Error('The E-Bilanz didn\'t load.');
                }
            });
            return dialog;
        }

        beforeEach(() => {
            removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        });

        afterEach(() => {
            vi.useRealTimers();
            document.body.replaceChildren();
        });

        test('has no step of the E-Bilanz, which is filed from its obligation once the fiscal year is closed', async () => {
            const [, root] = await renderFiled(HostComponent);

            expect(getSteps(root).map(step => BookkeepingTestingUtilities.getText(step)))
                .toEqual([expect.stringContaining('Details'), expect.stringContaining('Balance sheet & income statement'), expect.stringContaining('Closing')]);
            expect(root.querySelector('ngx-e-bilanz')).toBeNull();
        });

        test('lists every obligation of a closed fiscal year, the E-Bilanz with the button that files it', async () => {
            vi.useFakeTimers({ now: BEFORE_DEADLINES, toFake: ['Date'] });
            const [fixture, root] = await renderFiled(HostComponent);

            await showObligations(fixture, root);

            expect(getSteps(root)).toHaveLength(4);
            expect(root.querySelectorAll('ngx-obligation')).toHaveLength(3);
            const eBilanz: HTMLElement = findObligation(root, 'E-Bilanz');
            expect(BookkeepingTestingUtilities.getText(eBilanz)).toContain('Open');
            // filed in its dialog, not marked here
            expect(getButtonTexts(eBilanz)).toEqual(['File']);
            expect(eBilanz.querySelector('input')).toBeNull();
            expect(eBilanz.querySelector('button')?.getAttribute('aria-label'))
                .toBe('File: "Prepare the E-Bilanz of the fiscal year and file it with the tax administration, § 5b EStG."');
            expect(getButtonTexts(findObligation(root, 'adopt'))).toContain('Mark as done');
        });

        test('says that the E-Bilanz can\'t be done here while the app registered no action for it, which the api has actions on', async () => {
            const [fixture, root] = await renderFiled(HostComponent, {}, false);

            await showObligations(fixture, root);

            const eBilanz: HTMLElement = findObligation(root, 'E-Bilanz');
            expect(getButtonTexts(eBilanz)).toEqual([]);
            expect(eBilanz.querySelector('[role="alert"]')?.textContent.trim()).toBe('This can\'t be done here, as the app doesn\'t offer it yet.');
            // one recorded by hand needs no action
            expect(getButtonTexts(findObligation(root, 'adopt'))).toContain('Mark as done');
        });

        test('opens the E-Bilanz in a dialog with what the api grants on its obligation, and loads the obligations again once it is closed', async () => {
            const [fixture, root] = await renderFiled(HostComponent, { stage: 'prepared', transmitter: 'no-certificate' });
            await showObligations(fixture, root);
            const loads: number = countObligationLoads();

            const dialog: HTMLDialogElement = await openEBilanz(fixture, root, 'File');

            // headed once, by the dialog, which the heading labels
            const headings: HTMLElement[] = [...dialog.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')];
            expect(headings.filter(heading => heading.textContent.trim() === 'E-Bilanz 2025')).toHaveLength(1);
            expect(dialog.getAttribute('aria-labelledby')).toBe(headings[0]?.id);
            expect(dialog.querySelector('ui-badge')?.textContent.trim()).toBe('Prepared');
            expect(findEBilanzParts(dialog)).toEqual(['ngx-e-bilanz-filing', 'ngx-e-bilanz-certificate']);

            FormTestingUtilities.click(dialog, 'Close');
            await BookkeepingTestingUtilities.renderAnswered(fixture);

            expect(document.querySelector('dialog[open]')).toBeNull();
            expect(countObligationLoads()).toBe(loads + 1);
        });

        test('closes the dialog of the E-Bilanz once a link leads to another page, like the one of a finding to the journal', async () => {
            TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'journal', children: [] }])] });
            const [fixture, root] = await renderFiled(HostComponent, { stage: 'prepared' });
            await showObligations(fixture, root);
            await openEBilanz(fixture, root, 'File');

            // a finding that links to an element in it only changes the fragment, which keeps it open
            await TestBed.inject(Router).navigateByUrl('/#e-bilanz-position');
            await BookkeepingTestingUtilities.renderAnswered(fixture);
            expect(document.querySelector('dialog[open]')).not.toBeNull();

            await TestBed.inject(Router).navigateByUrl('/journal');
            await BookkeepingTestingUtilities.renderAnswered(fixture);

            expect(document.querySelector('dialog[open]')).toBeNull();
        });

        test('closes the dialog of the E-Bilanz once it is filed in it, and shows its obligation as done', async () => {
            const [fixture, root] = await renderFiled(HostComponent, { stage: 'tested', transmitter: 'configured' });
            await showObligations(fixture, root);
            const dialog: HTMLDialogElement = await openEBilanz(fixture, root, 'File');

            // the api sends in the background, and the E-Bilanz loads again until it has the result
            vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
            FormTestingUtilities.click(dialog, 'Send to the tax administration');
            await answer(fixture, 'Send for real');
            await vi.advanceTimersByTimeAsync(6000);
            await BookkeepingTestingUtilities.renderAnswered(fixture);
            await vi.waitFor(async () => {
                await BookkeepingTestingUtilities.renderAnswered(fixture);
                if (document.querySelector('dialog[open]') != undefined) {
                    throw new Error('A dialog is still open.');
                }
            });
            await BookkeepingTestingUtilities.renderAnswered(fixture);

            const eBilanz: HTMLElement = findObligation(root, 'E-Bilanz');
            expect(BookkeepingTestingUtilities.getText(eBilanz)).toContain('Done');
            expect(getButtonTexts(eBilanz)).toEqual(['Show E-Bilanz']);
            expect(getCurrentStep(root)).toContain('Obligations');
        });

        test('shows the E-Bilanz of a filed obligation to every user, without closing it by itself', async () => {
            const [fixture, root] = await renderFiled(HostComponent, { stage: 'transmitted', transmitter: 'configured', grantedActions: [] });
            await showObligations(fixture, root);

            const eBilanz: HTMLElement = findObligation(root, 'E-Bilanz');
            expect(BookkeepingTestingUtilities.getText(eBilanz)).toContain('Done');
            // granted nothing, nothing is marked, but the E-Bilanz shows, which says what the user may do
            expect(findObligation(root, 'adopt').querySelector('button')).toBeNull();
            expect(getButtonTexts(eBilanz)).toEqual(['Show E-Bilanz']);

            const dialog: HTMLDialogElement = await openEBilanz(fixture, root, 'Show E-Bilanz');

            expect(dialog.open).toBe(true);
            expect(dialog.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
            // nothing granted on its obligation, so it is neither filed nor is its certificate shown
            expect(findEBilanzParts(dialog)).toEqual([]);
        });

        test('opens the guide to filling in the forms of an obligation with fillIn by hand, besides marking it as done', async () => {
            const [fixture, root] = await renderFiled(HostComponent, { corporateTaxReturn: true });
            await showObligations(fixture, root);
            const obligation: HTMLElement = findObligation(root, 'corporate income tax');
            // only the one the api tells how to fill in
            expect(findObligation(root, 'adopt').textContent).not.toContain('Fill in');
            expect(obligation.querySelector('button')?.getAttribute('aria-label'))
                .toBe('Fill in: File the corporate income tax return of the fiscal year with the tax office, § 31 KStG and § 149 AO.');

            FormTestingUtilities.click(obligation, 'Fill in');
            const dialog: HTMLDialogElement = await waitForDialog();
            await vi.waitFor(async () => {
                await BookkeepingTestingUtilities.renderAnswered(fixture);
                if (dialog.querySelector('li') == undefined) {
                    throw new Error('The guide didn\'t load.');
                }
            });

            expect(BookkeepingTestingUtilities.getText(dialog.querySelector('h2'))).toBe('Körperschaftsteuererklärung 2025');
            expect(BookkeepingTestingUtilities.getText(dialog.querySelector('li'))).toContain('Line 11 Jahresüberschuss/-fehlbetrag Das Ergebnis der Gewinn- und Verlustrechnung. 14430');
            expect(BookkeepingTestingUtilities.getText(obligation)).toContain('Mark as done');
        });

        test('marks an obligation recorded by hand as done today, and as open again', async () => {
            vi.useFakeTimers({ now: BEFORE_DEADLINES, toFake: ['Date'] });
            const [fixture, root] = await renderFiled(HostComponent);
            await showObligations(fixture, root);
            const obligation: HTMLElement = findObligation(root, 'adopt');

            FormTestingUtilities.click(obligation, 'Mark as done');
            await BookkeepingTestingUtilities.renderAnswered(fixture);

            // the day of the date input, at midnight UTC as the api takes days
            expect(findLastRequest('PUT')?.body).toEqual({ fulfilledAt: BookkeepingDayUtilities.resolveToday() });
            expect(obligation.querySelector('p[role="status"]')?.textContent.trim()).toBe('It was marked as done.');
            expect(BookkeepingTestingUtilities.getText(obligation)).toContain('Done Due on 11/30/2026 Done on');
            expect(obligation.querySelector('button')?.getAttribute('aria-label'))
                .toBe('Undo "Have the shareholders adopt the annual accounts of the fiscal year, § 42a (2) GmbHG."');

            FormTestingUtilities.click(obligation, 'Undo');
            await BookkeepingTestingUtilities.renderAnswered(fixture);

            expect(findLastRequest('DELETE')?.url).toBe(`${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}/obligations/hgb-corporation/adoption/fulfillment`);
            expect(obligation.querySelector('p[role="status"]')?.textContent.trim()).toBe('It is open again.');
            expect(BookkeepingTestingUtilities.getText(obligation)).toContain('Open Due on 11/30/2026');
        });
    });
});