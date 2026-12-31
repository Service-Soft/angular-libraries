import { EBilanzService, provideAnnualStatementObligationActions, provideBookkeepingConfig, provideFiscalYearFilingResolver } from '@service-soft/ngx-bookkeeping/api';
import { resolveEBilanzObligationAction } from '@service-soft/ngx-bookkeeping/e-bilanz-action';
import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';
import { FakeAnswer } from 'testing/http';
import { BookkeepingDraftExpenseModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { BALANCE_SHEET_2026,
    BOOKKEEPING_BASE_URL,
    createVatReturn,
    FISCAL_YEAR_2026,
    FISCAL_YEAR_IDS,
    INCOME_STATEMENT_2026,
    LEGAL_RESERVE_PROPOSAL,
    STATEMENT_FORMS_2026,
    toJson } from '../fixtures/bookkeeping.fixtures';
import { FakeEBilanzBackendOptions } from '../fixtures/fake-e-bilanz-backend-options.model';
import { AnnualStatementChecksDirective } from './annual-statement-checks.directive';
import { AnnualStatementComponent } from './annual-statement.component';
import { FiscalYearDraftsComponent } from './fiscal-year-drafts.component';

// the buttons of the obligations, and the dialog one of them opened.
const OBLIGATION_BUTTONS: string = 'ngx-obligation button';
const OPEN_DIALOG: string = 'dialog[open]';

const PROPOSALS: string = `GET fiscal-years/${FISCAL_YEAR_IDS.year2026}/closing-proposals`;

// the statements of the open fiscal year 2026, and what the closed fiscal year 2025 is asked for: nothing.
const STATEMENTS: Record<string, FakeAnswer> = {
    [`GET fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms`]: BookkeepingStoryUtilities.getAnswer(STATEMENT_FORMS_2026),
    'GET reports/balance-sheet': BookkeepingStoryUtilities.getAnswer(BALANCE_SHEET_2026),
    'GET reports/income-statement': BookkeepingStoryUtilities.getAnswer(INCOME_STATEMENT_2026),
    [`GET fiscal-years/${FISCAL_YEAR_IDS.year2025}/obligations`]: { status: 200, body: [] }
};

// the books and the E-Bilanz of the fixtures, whose fiscal year 2025 is closed, for a user who may reopen it, and whom
// the api grants every action on the obligations unless the options say otherwise. The E-Bilanz is filed in its dialog
// from its obligation, and the dialog that reopens a fiscal year knows from the E-Bilanz whether it is filed.
function provideEBilanz(options: FakeEBilanzBackendOptions): ReturnType<typeof BookkeepingStoryUtilities.provideEBilanzBackend> {
    return BookkeepingStoryUtilities.provideEBilanzBackend(options, {}, [
        provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, canReopen: true }),
        provideFiscalYearFilingResolver(EBilanzService),
        provideAnnualStatementObligationActions(resolveEBilanzObligationAction)
    ]);
}

// the annual statement of a fiscal year, with the link back to the table of every fiscal year.
function renderFiscalYear(fiscalYearId: string, attributes: string = ''): StoryObj<AnnualStatementComponent>['render'] {
    return () => ({
        template: `
            <ngx-annual-statement class="max-w-5xl" fiscalYearId="${fiscalYearId}" [backLink]="['/annual-statements']" ${attributes} />
        `
    });
}

// goes on to the next step with the button below the step.
async function next(canvasElement: HTMLElement): Promise<void> {
    const step: HTMLElement = await DomTestingUtilities
        .waitForElement(canvasElement, 'ui-stepper > ui-stepper-panel > ui-form:not([hidden])');
    const buttons: HTMLButtonElement[] = [...step.querySelectorAll<HTMLButtonElement>('button')]
        .filter(button => button.textContent.trim() === 'Next');
    buttons.at(-1)?.click();
    await new Promise(resolve => setTimeout(resolve, 50));
}

// shows the obligations of the closed fiscal year 2025, which it opens at while one is open.
async function showObligations(canvasElement: HTMLElement): Promise<void> {
    await DomTestingUtilities.waitForElement(canvasElement, 'ngx-obligation');
}

// opens the dialog of the E-Bilanz from its obligation by the button of the label, and waits until it loaded.
async function openEBilanz(canvasElement: HTMLElement, label: string): Promise<void> {
    await showObligations(canvasElement);
    const button: HTMLButtonElement = await DomTestingUtilities
        .waitForElement(canvasElement, OBLIGATION_BUTTONS, label);
    button.click();
    const dialog: HTMLDialogElement = await DomTestingUtilities.waitForElement(document, OPEN_DIALOG);
    await DomTestingUtilities.waitForElement(dialog, '[role="tablist"]');
}

// goes back from the obligations of the closed fiscal year 2025 to its closing, and opens the dialog that reopens it.
async function openReopening(canvasElement: HTMLElement): Promise<HTMLDialogElement> {
    await showObligations(canvasElement);
    const steps: HTMLButtonElement[] = [...canvasElement.querySelectorAll<HTMLButtonElement>('ui-stepper > ol > li button')];
    steps.find(button => button.textContent.includes('Closing'))?.click();
    const reopen: HTMLButtonElement = await DomTestingUtilities
        .waitForElement<HTMLButtonElement>(canvasElement, 'ngx-fiscal-year-closing button', 'Reopen fiscal year');
    reopen.click();
    const dialog: HTMLDialogElement = await DomTestingUtilities.waitForElement(document, OPEN_DIALOG);
    await DomTestingUtilities.waitForElement(dialog, 'textarea');
    return dialog;
}

const meta: Meta<AnnualStatementComponent> = {
    title: 'Bookkeeping/Annual statement',
    component: AnnualStatementComponent,
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2026)
};
export default meta;

type Story = StoryObj<AnnualStatementComponent>;

// the open fiscal year 2026 at its details, without the E-Bilanz, which the app doesn't provide the config of.
export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend(
            { ...STATEMENTS, [PROPOSALS]: { status: 200, body: toJson([LEGAL_RESERVE_PROPOSAL]) } },
            { conformances: { 'ug-legal-reserve': 'Legal reserve of a UG' } }
        )
    ]
};

// what the app checks before closing, below the details.
export const WithChecks: Story = {
    decorators: Default.decorators,
    render: () => ({
        template: `
            <ngx-annual-statement class="max-w-5xl" fiscalYearId="${FISCAL_YEAR_IDS.year2026}">
                <ng-template ngxAnnualStatementChecks let-fiscalYear>
                    <p class="text-body">Every transaction of the bank until {{ fiscalYear.end.toLocaleDateString() }} is matched.</p>
                </ng-template>
            </ngx-annual-statement>
        `,
        moduleMetadata: { imports: [AnnualStatementChecksDirective] }
    })
};

// the drafts dated inside the fiscal year as a check, which keep an api that refuses that from closing it.
export const WithDrafts: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            ...STATEMENTS,
            [PROPOSALS]: { status: 200, body: [] },
            [`GET fiscal-years/${FISCAL_YEAR_IDS.year2026}/drafts`]: BookkeepingStoryUtilities.getAnswer({
                expenses: [
                    {
                        id: 'e1',
                        documentNumber: 'EO-2026-04',
                        documentDate: '2026-04-01T00:00:00.000Z',
                        supplier: 'Example Offices Ltd.',
                        supplierId: 'supplier-1'
                    }
                ],
                invoices: [{ id: 'i1', number: 'RE-2026-0003', date: '2026-12-20T00:00:00.000Z', recipient: 'Example Customer GmbH' }]
            })
        })
    ],
    render: () => ({
        template: `
            <ngx-annual-statement class="max-w-5xl" fiscalYearId="${FISCAL_YEAR_IDS.year2026}">
                <ng-template ngxAnnualStatementChecks let-fiscalYear>
                    <ngx-fiscal-year-drafts [fiscalYear]="fiscalYear" [expenseLink]="expenseLink" />
                </ng-template>
            </ngx-annual-statement>
        `,
        props: { expenseLink: (expense: BookkeepingDraftExpenseModel) => ['/suppliers', expense.supplierId] },
        moduleMetadata: { imports: [AnnualStatementChecksDirective, FiscalYearDraftsComponent] }
    })
};

// the balance sheet and the income statement of the fiscal year, each in a tab.
export const Statements: Story = {
    decorators: Default.decorators,
    play: async ({ canvasElement }) => {
        await next(canvasElement);
    }
};

// the reserve of a UG to post before closing it.
export const Closing: Story = {
    decorators: Default.decorators,
    play: async ({ canvasElement }) => {
        await next(canvasElement);
        await next(canvasElement);
    }
};

// the first fiscal year of the books says what the company was before it.
export const FirstFiscalYear: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            ...STATEMENTS,
            'GET fiscal-years': { status: 200, body: toJson([FISCAL_YEAR_2026]) },
            [PROPOSALS]: { status: 200, body: [] }
        })
    ]
};

// the books have no fiscal year of the id, like after a link to one that was never added.
export const NotFound: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({})],
    render: renderFiscalYear('2f8e6d5c-4b32-4031-8c7b-9e5f4d2c8b63')
};

// a user without the permission to close a fiscal year.
export const ProposalsFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ ...STATEMENTS, [PROPOSALS]: { status: 403 } })],
    play: Closing.play
};

// the closed fiscal year 2025 at its obligations, whose E-Bilanz isn't filed: a button files it in its dialog, and those
// recorded by hand are marked as done here.
export const Obligations: Story = {
    decorators: [provideEBilanz({ stage: 'prepared' })],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        await showObligations(canvasElement);
    }
};

// the corporate income tax return as well, whose forms are filled in by hand with the guide of its button "Fill in".
export const ObligationsWithFillIn: Story = {
    decorators: [provideEBilanz({ stage: 'prepared', corporateTaxReturn: true })],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        await showObligations(canvasElement);
    }
};

// the returns of the VAT of 2025, folded below what the fiscal year is asked for as a whole.
export const ObligationsDuringYear: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            ...STATEMENTS,
            [`GET fiscal-years/${FISCAL_YEAR_IDS.year2025}/obligations`]: BookkeepingStoryUtilities.getAnswer([
                {
                    ...createVatReturn(2025, 12, '0'),
                    conformance: 'hgb-corporation',
                    name: 'adoption',
                    title: undefined,
                    description: 'Have the shareholders adopt the annual accounts of the fiscal year, § 42a (2) GmbHG.',
                    dueOn: '2026-11-30T00:00:00.000Z',
                    fulfillableFrom: undefined,
                    amount: undefined,
                    fillIn: false
                },
                createVatReturn(2025, 11, '285', true),
                createVatReturn(2025, 12, '171')
            ])
        })
    ],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        await showObligations(canvasElement);
        (await DomTestingUtilities.waitForElement<HTMLElement>(canvasElement, 'ngx-annual-statement-obligations summary')).click();
    }
};

// the guide to filling in the corporate income tax return, opened from its obligation.
export const FillInDialog: Story = {
    decorators: [provideEBilanz({ stage: 'prepared', corporateTaxReturn: true })],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        await showObligations(canvasElement);
        const fillIn: HTMLButtonElement = await DomTestingUtilities
            .waitForElement<HTMLButtonElement>(canvasElement, OBLIGATION_BUTTONS, 'Fill in');
        fillIn.click();
        const dialog: HTMLDialogElement = await DomTestingUtilities.waitForElement(document, OPEN_DIALOG);
        await DomTestingUtilities.waitForElement(dialog, 'li');
    }
};

// the guide to filling in the trade tax return, opened from its obligation.
export const TradeTaxFillInDialog: Story = {
    decorators: [provideEBilanz({ stage: 'prepared', corporateTaxReturn: true })],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        await showObligations(canvasElement);
        const buttons: HTMLButtonElement[] = [...canvasElement.querySelectorAll<HTMLButtonElement>(OBLIGATION_BUTTONS)]
            .filter(button => button.textContent.trim() === 'Fill in');
        buttons.at(-1)?.click();
        const dialog: HTMLDialogElement = await DomTestingUtilities.waitForElement(document, OPEN_DIALOG);
        await DomTestingUtilities.waitForElement(dialog, 'li');
    }
};

// the E-Bilanz is filed, and its button shows it.
export const ObligationsEBilanzFiled: Story = {
    decorators: [provideEBilanz({ stage: 'transmitted', transmitter: 'configured' })],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        await showObligations(canvasElement);
    }
};

// the dialog of the E-Bilanz, opened from its obligation, for a user who may do everything in it.
export const EBilanzDialog: Story = {
    decorators: [provideEBilanz({ stage: 'prepared' })],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        await openEBilanz(canvasElement, 'File');
    }
};

// the dialog of a filed E-Bilanz.
export const EBilanzDialogFiled: Story = {
    decorators: [provideEBilanz({ stage: 'transmitted', transmitter: 'configured' })],
    render: EBilanzDialog.render,
    play: async ({ canvasElement }) => {
        await openEBilanz(canvasElement, 'Show E-Bilanz');
    }
};

// the dialog that reopens the closed fiscal year 2025, whose E-Bilanz isn't filed: what reopening does, and its reason.
export const Reopen: Story = {
    decorators: [provideEBilanz({ stage: 'prepared' })],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        await openReopening(canvasElement);
    }
};

// reopening a fiscal year whose E-Bilanz is filed, which is only reopened to correct it.
export const ReopenFiled: Story = {
    decorators: [provideEBilanz({ stage: 'transmitted', transmitter: 'configured' })],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        const dialog: HTMLDialogElement = await openReopening(canvasElement);
        await DomTestingUtilities.waitForElement(dialog, 'input[type="checkbox"]');
    }
};

// the api refuses it while the fiscal year after it is closed, which is reopened first.
export const ReopenRefused: Story = {
    decorators: [provideEBilanz({ laterYearClosed: true })],
    render: renderFiscalYear(FISCAL_YEAR_IDS.year2025),
    play: async ({ canvasElement }) => {
        const dialog: HTMLDialogElement = await openReopening(canvasElement);
        const reason: HTMLTextAreaElement = await DomTestingUtilities.waitForElement(dialog, 'textarea');
        reason.value = 'Depreciation of the office equipment missing';
        reason.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        await new Promise(resolve => setTimeout(resolve, 50));
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(dialog, 'button[type="submit"]')).click();
        // the ErrorHandler of the app shows the refusal in a dialog of its own
        await DomTestingUtilities.waitForElement(document, OPEN_DIALOG, 'needs to be reopened');
        // the button is enabled again, whose color fades back
        await new Promise(resolve => setTimeout(resolve, 300));
    }
};