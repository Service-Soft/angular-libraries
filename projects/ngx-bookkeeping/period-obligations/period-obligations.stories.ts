import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';
import { BookkeepingObligationModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { createSalesList, createVatReturn, FISCAL_YEAR_IDS, FISCAL_YEAR_REQUIREMENTS_WITH_VAT, VAT_RETURN_EXPORTERS, VAT_RETURN_FILL_IN, VAT_VALUES_OBLIGATION } from '../fixtures/bookkeeping.fixtures';
import { PeriodObligationsComponent } from './period-obligations.component';

// by the current day, as what is due follows from it
const NOW: Date = new Date();
const YEAR: number = NOW.getUTCFullYear();
const MONTH: number = NOW.getUTCMonth() + 1;

// one more month for each return, so what is due now is never overdue
const DUE: BookkeepingObligationModel = {
    ...createVatReturn(YEAR, MONTH - 1, '171'),
    dueOn: new Date(Date.UTC(YEAR, MONTH, 10)).toISOString()
};
const OVERDUE: BookkeepingObligationModel = createVatReturn(YEAR, MONTH - 2, '-86.40');
const NEXT: BookkeepingObligationModel = {
    ...createVatReturn(YEAR, MONTH, '0'),
    dueOn: new Date(Date.UTC(YEAR, MONTH + 1, 10)).toISOString()
};
const FILED: BookkeepingObligationModel[] = [6, 5, 4, 3].map(before => createVatReturn(YEAR, MONTH - before, String(before * 95), true));

const meta: Meta<PeriodObligationsComponent> = {
    title: 'Bookkeeping/Period obligations',
    component: PeriodObligationsComponent,
    render: () => ({ template: '<ngx-period-obligations class="max-w-3xl" conformance="ustg" heading="VAT returns" canManage />' })
};
export default meta;

type Story = StoryObj<PeriodObligationsComponent>;

function provideObligations(obligations: BookkeepingObligationModel[]): ReturnType<typeof BookkeepingStoryUtilities.provideBackend> {
    const path: string = `fiscal-years/${FISCAL_YEAR_IDS.year2026}/obligations/ustg/${DUE.name}`;
    return BookkeepingStoryUtilities.provideBackend({
        [`POST fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: BookkeepingStoryUtilities.getAnswer(FISCAL_YEAR_REQUIREMENTS_WITH_VAT),
        'GET obligations': BookkeepingStoryUtilities.getAnswer([{ fiscalYearId: FISCAL_YEAR_IDS.year2026, obligations }]),
        [`GET ${path}/fill-in`]: BookkeepingStoryUtilities.getAnswer(VAT_RETURN_FILL_IN),
        [`PUT ${path}/fulfillment`]: BookkeepingStoryUtilities.getAnswer({ ...DUE, fulfilledAt: NOW.toISOString() })
    });
}

export const Default: Story = {
    decorators: [provideObligations([...FILED, DUE, NEXT])]
};

// one whose deadline has passed, which the tax office pays back, above the one that is due.
export const Overdue: Story = {
    decorators: [provideObligations([...FILED, OVERDUE, DUE, NEXT])]
};

// an amount that isn't what the books come to.
export const WithAnotherAmount: Story = {
    decorators: Default.decorators,
    play: async ({ canvasElement }) => {
        const input: HTMLInputElement = await DomTestingUtilities.waitForElement(canvasElement, 'ui-input-number input');
        input.value = '200';
        input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    }
};

// those that are done, below the others.
export const WithDone: Story = {
    decorators: Default.decorators,
    play: async ({ canvasElement }) => {
        const summary: HTMLElement = await DomTestingUtilities.waitForElement(canvasElement, 'summary');
        summary.click();
    }
};

// an api that writes the returns as files, to file them with another program.
export const WithFiles: Story = {
    decorators: [provideObligations([...FILED, { ...DUE, exporters: VAT_RETURN_EXPORTERS }, NEXT])]
};

// beside the return of the VAT, one that states no amount to pay.
export const EuSalesList: Story = {
    name: 'EU sales list',
    decorators: [provideObligations([
        ...FILED,
        DUE,
        { ...createSalesList(YEAR, 1), fulfillableFrom: DUE.fulfillableFrom, dueOn: new Date(Date.UTC(YEAR, MONTH, 25)).toISOString() },
        NEXT
    ])]
};

export const NothingDue: Story = {
    decorators: [provideObligations([...FILED, NEXT])]
};

// what the returns need to know first, which the button enters.
export const ValuesMissing: Story = {
    decorators: [provideObligations([VAT_VALUES_OBLIGATION])]
};