import { EBilanzService, provideBookkeepingConfig, provideFiscalYearFilingResolver } from '@service-soft/ngx-bookkeeping/api';
import { Meta, StoryObj } from '@storybook/angular';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { BOOKKEEPING_BASE_URL, FISCAL_YEAR_2026, FISCAL_YEAR_IDS, LEGAL_RESERVE_PROPOSAL, toJson } from '../fixtures/bookkeeping.fixtures';
import { FakeEBilanzBackendOptions } from '../fixtures/fake-e-bilanz-backend-options.model';
import { FiscalYearsComponent } from './fiscal-years.component';

// the books and the E-Bilanz of the fixtures, whose fiscal year 2025 is closed, for a user who may reopen it. The
// dialog knows from the E-Bilanz whether it is filed.
function provideReopening(options: FakeEBilanzBackendOptions): ReturnType<typeof BookkeepingStoryUtilities.provideEBilanzBackend> {
    return BookkeepingStoryUtilities.provideEBilanzBackend(options, {}, [
        provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, canReopen: true }),
        provideFiscalYearFilingResolver(EBilanzService)
    ]);
}

// opens the fiscal year 2025 from the table, and the dialog that reopens it.
async function openReopening(canvasElement: HTMLElement): Promise<HTMLDialogElement> {
    const table: HTMLElement = await BookkeepingStoryUtilities.waitForElement(canvasElement, 'ui-local-table');
    (await BookkeepingStoryUtilities.waitForElement<HTMLButtonElement>(table, 'button', '2025')).click();
    // the fiscal year of today shows first, which can be closed as well
    await BookkeepingStoryUtilities.waitForElement(canvasElement, 'ui-heading', 'Fiscal year 2025');
    const reopenButton: HTMLButtonElement = await BookkeepingStoryUtilities.waitForElement<HTMLButtonElement>(
        canvasElement,
        'ngx-fiscal-year-closing button',
        'Reopen fiscal year'
    );
    reopenButton.click();
    const dialog: HTMLDialogElement = await BookkeepingStoryUtilities.waitForElement(document, 'dialog[open]');
    await BookkeepingStoryUtilities.waitForElement(dialog, 'textarea');
    return dialog;
}

const PROPOSALS: string = `GET fiscal-years/${FISCAL_YEAR_IDS.year2026}/closing-proposals`;

const meta: Meta<FiscalYearsComponent> = {
    title: 'Bookkeeping/Fiscal years',
    component: FiscalYearsComponent,
    render: () => ({ template: '<ngx-fiscal-years class="max-w-4xl" />' })
};
export default meta;

type Story = StoryObj<FiscalYearsComponent>;

// the open fiscal year with the reserve of a UG to post before closing it.
export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend(
            { [PROPOSALS]: { status: 200, body: toJson([LEGAL_RESERVE_PROPOSAL]) } },
            { conformances: { 'ug-legal-reserve': 'Legal reserve of a UG' } }
        )
    ]
};

// the first fiscal year of the books says what the company was before it.
export const FirstFiscalYear: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET fiscal-years': { status: 200, body: toJson([FISCAL_YEAR_2026]) },
            [PROPOSALS]: { status: 200, body: [] }
        })
    ]
};

export const NoFiscalYears: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'GET fiscal-years': { status: 200, body: [] } })]
};

// a user without the permission to close a fiscal year.
export const ProposalsFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [PROPOSALS]: { status: 403 } })]
};

// the dialog that reopens the closed fiscal year 2025, whose E-Bilanz isn't filed: what reopening does, and its reason.
export const Reopen: Story = {
    decorators: [provideReopening({ stage: 'prepared' })],
    play: async ({ canvasElement }) => {
        await openReopening(canvasElement);
    }
};

// reopening a fiscal year whose E-Bilanz is filed, which is only reopened to correct it.
export const ReopenFiled: Story = {
    decorators: [provideReopening({ stage: 'transmitted', transmitter: 'configured' })],
    play: async ({ canvasElement }) => {
        const dialog: HTMLDialogElement = await openReopening(canvasElement);
        await BookkeepingStoryUtilities.waitForElement(dialog, 'input[type="checkbox"]');
    }
};

// the api refuses it while the fiscal year after it is closed, which is reopened first.
export const ReopenRefused: Story = {
    decorators: [provideReopening({ laterYearClosed: true })],
    play: async ({ canvasElement }) => {
        const dialog: HTMLDialogElement = await openReopening(canvasElement);
        const reason: HTMLTextAreaElement = await BookkeepingStoryUtilities.waitForElement(dialog, 'textarea');
        reason.value = 'Depreciation of the office equipment missing';
        reason.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        await new Promise(resolve => setTimeout(resolve, 50));
        (await BookkeepingStoryUtilities.waitForElement<HTMLButtonElement>(dialog, 'button[type="submit"]')).click();
        await BookkeepingStoryUtilities.waitForElement(dialog, '[role="alert"]');
        // the button is enabled again, whose color fades back
        await new Promise(resolve => setTimeout(resolve, 300));
    }
};