import { Meta, StoryObj } from '@storybook/angular';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { BALANCE_SHEET_2026, BALANCE_SHEET_WITH_UNMAPPED, FISCAL_YEAR_IDS, STATEMENT_FORMS_2026 } from '../fixtures/bookkeeping.fixtures';
import { BalanceSheetComponent } from './balance-sheet.component';

const BALANCE_SHEET: string = 'GET reports/balance-sheet';

// the forms of the api, offered with the one that applies to the fiscal year chosen.
const FORMS: string = `GET fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms`;

const meta: Meta<BalanceSheetComponent> = {
    title: 'Bookkeeping/Balance sheet',
    component: BalanceSheetComponent,
    render: () => ({ template: '<ngx-balance-sheet class="max-w-3xl" />' })
};
export default meta;

type Story = StoryObj<BalanceSheetComponent>;

export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [FORMS]: BookkeepingStoryUtilities.getAnswer(STATEMENT_FORMS_2026),
            [BALANCE_SHEET]: BookkeepingStoryUtilities.getAnswer(BALANCE_SHEET_2026)
        })
    ]
};

export const Final: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [FORMS]: BookkeepingStoryUtilities.getAnswer(STATEMENT_FORMS_2026),
            [BALANCE_SHEET]: BookkeepingStoryUtilities.getAnswer({ ...BALANCE_SHEET_2026, closed: true })
        })
    ]
};

export const UnmappedAccounts: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [FORMS]: BookkeepingStoryUtilities.getAnswer(STATEMENT_FORMS_2026),
            [BALANCE_SHEET]: BookkeepingStoryUtilities.getAnswer(BALANCE_SHEET_WITH_UNMAPPED)
        })
    ]
};

// a fiscal year whose balance sheet has a single form, so there is nothing to choose.
export const SingleForm: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [FORMS]: BookkeepingStoryUtilities.getAnswer({
                ...STATEMENT_FORMS_2026,
                balanceSheet: { applies: 'hgb.balance-sheet', forms: [{ id: 'hgb.balance-sheet', name: 'Balance sheet (§ 266 HGB)' }] }
            }),
            [BALANCE_SHEET]: BookkeepingStoryUtilities.getAnswer(BALANCE_SHEET_2026)
        })
    ]
};

/* eslint-disable unicorn/no-null -- the api answers null for the year before the first fiscal year of the books */
export const NoPreviousYear: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [FORMS]: BookkeepingStoryUtilities.getAnswer(STATEMENT_FORMS_2026),
            [BALANCE_SHEET]: BookkeepingStoryUtilities.getAnswer({
                ...BALANCE_SHEET_2026,
                previousFiscalYearId: null,
                previousEnd: null,
                positions: BALANCE_SHEET_2026.positions.map(position => ({ ...position, previousAmount: null }))
            })
        })
    ]
};
/* eslint-enable unicorn/no-null */
