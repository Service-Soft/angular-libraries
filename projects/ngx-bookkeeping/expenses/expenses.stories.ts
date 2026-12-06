import { Meta, StoryObj } from '@storybook/angular';
import { ErrorResponseBody, ExpenseModel, PaginationResult } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { DRAFT_EXPENSE, EXPENSE_IDS, EXPENSE_PAGE, RECORDED_EXPENSE } from '../fixtures/bookkeeping.fixtures';
import { ExpensesComponent } from './expenses.component';

const EXPENSES: string = 'GET expenses';

const CLOSED_MESSAGE: string = 'The day 2026-04-01 falls into no open fiscal year.';

const CLOSED: ErrorResponseBody = { status: 409, name: 'ConflictError', message: CLOSED_MESSAGE, paragraphs: [CLOSED_MESSAGE] };

const meta: Meta<ExpensesComponent> = {
    title: 'Bookkeeping/Expenses',
    component: ExpensesComponent,
    render: args => ({ props: args, template: '<ngx-expenses class="max-w-4xl" [canManage]="canManage" />' }),
    args: { canManage: true }
};
export default meta;

type Story = StoryObj<ExpensesComponent>;

const RECORDED_DRAFT: ExpenseModel = { ...DRAFT_EXPENSE, recordedAt: new Date() };

// a draft is changed, recorded or deleted, a recorded expense corrected, and a new one entered in the dialog.
export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer(EXPENSE_PAGE),
            [`POST expenses/${EXPENSE_IDS.draft}/recording`]: BookkeepingStoryUtilities.getAnswer(RECORDED_DRAFT),
            [`DELETE expenses/${EXPENSE_IDS.draft}`]: { status: 204 },
            'POST expenses': BookkeepingStoryUtilities.getAnswer(DRAFT_EXPENSE),
            [`POST expenses/${EXPENSE_IDS.recorded}/correction`]: BookkeepingStoryUtilities.getAnswer(RECORDED_EXPENSE)
        })
    ]
};

// without the permission to manage expenses, their receipts are only downloaded.
export const ReadOnly: Story = {
    args: { canManage: false },
    decorators: [BookkeepingStoryUtilities.provideBackend({ [EXPENSES]: BookkeepingStoryUtilities.getAnswer(EXPENSE_PAGE) })]
};

// recording the draft shows the message of the api.
export const Refused: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer(EXPENSE_PAGE),
            [`POST expenses/${EXPENSE_IDS.draft}/recording`]: { status: 409, body: CLOSED }
        })
    ]
};

const PAGE_OF_MANY: PaginationResult<ExpenseModel> = { ...EXPENSE_PAGE, totalAmount: 64 };

export const Pages: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [EXPENSES]: BookkeepingStoryUtilities.getAnswer(PAGE_OF_MANY) })]
};

const EMPTY_PAGE: PaginationResult<ExpenseModel> = { items: [], totalAmount: 0 };

export const NoExpenses: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [EXPENSES]: BookkeepingStoryUtilities.getAnswer(EMPTY_PAGE) })]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [EXPENSES]: { status: 503 } })]
};