import { BookkeepingLink } from '@service-soft/ngx-bookkeeping/api';
import { Meta, StoryObj } from '@storybook/angular';
import { BookkeepingObligationModel, FiscalYearModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { FISCAL_YEAR_2025, FISCAL_YEAR_2026, FISCAL_YEAR_IDS, toJson } from '../fixtures/bookkeeping.fixtures';
import { AnnualStatementsComponent } from './annual-statements.component';

// the obligations of every closed fiscal year, those of 2025 here
const OBLIGATIONS: string = 'GET obligations';

const ADOPTION: BookkeepingObligationModel = {
    conformance: 'hgb-corporation',
    name: 'adoption',
    description: 'Have the shareholders adopt the annual accounts of the fiscal year.',
    dueOn: '2026-11-30T00:00:00.000Z',
    // eslint-disable-next-line unicorn/no-null -- the api answers null for one not done
    fulfilledAt: null,
    manual: true,
    grantedActions: []
};

// the route of the annual statement of a fiscal year, as an app gives it.
function getLink(fiscalYear: FiscalYearModel): BookkeepingLink {
    return ['/annual-statements', fiscalYear.id];
}

const meta: Meta<AnnualStatementsComponent> = {
    title: 'Bookkeeping/Annual statements',
    component: AnnualStatementsComponent,
    render: () => ({
        template: '<ngx-annual-statements class="max-w-4xl" [fiscalYearLink]="getLink" canManage />',
        props: { getLink }
    })
};
export default meta;

type Story = StoryObj<AnnualStatementsComponent>;

// the closed fiscal year 2025, whose annual accounts are still to be adopted, and the open fiscal year 2026, whose annual
// statement isn't started, in the select.
export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [OBLIGATIONS]: BookkeepingStoryUtilities.getAnswer([{ fiscalYearId: FISCAL_YEAR_IDS.year2025, obligations: [ADOPTION] }])
        })
    ]
};

// every obligation of the closed fiscal year 2025 is done.
export const Done: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [OBLIGATIONS]: BookkeepingStoryUtilities.getAnswer([
                {
                    fiscalYearId: FISCAL_YEAR_IDS.year2025,
                    obligations: [{ ...ADOPTION, fulfilledAt: '2026-11-20T00:00:00.000Z' }]
                }
            ])
        })
    ]
};

// the fiscal year 2025 has ended and isn't closed, so the select offers its annual statement first.
export const Due: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            // eslint-disable-next-line unicorn/no-null -- the api answers null for an open fiscal year
            'GET fiscal-years': { status: 200, body: toJson([{ ...FISCAL_YEAR_2025, closedAt: null }, FISCAL_YEAR_2026]) }
        })
    ]
};

export const NoFiscalYears: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'GET fiscal-years': { status: 200, body: [] } })]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'GET fiscal-years': { status: 503 } })]
};