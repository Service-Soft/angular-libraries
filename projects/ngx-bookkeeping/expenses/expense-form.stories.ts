import { Meta, StoryObj } from '@storybook/angular';
import { FakeAnswer } from 'testing/http';
import { ErrorResponseBody } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { DRAFT_EXPENSE, EXPENSE_IDS, RECORDED_EXPENSE, toJson } from '../fixtures/bookkeeping.fixtures';
import { ExpenseFormComponent } from './expense-form.component';

const CLOSED_MESSAGE: string = 'The day 2025-12-31 falls into the closed fiscal year 2025. Enter the expense into an open fiscal year.';

const CLOSED: ErrorResponseBody = { status: 409, name: 'ConflictError', message: CLOSED_MESSAGE, paragraphs: [CLOSED_MESSAGE] };

const SAVED: Record<string, FakeAnswer> = {
    'POST expense-receipts': { status: 200, body: { id: EXPENSE_IDS.receipt } },
    'POST expenses': { status: 200, body: toJson(DRAFT_EXPENSE) },
    [`PUT expenses/${EXPENSE_IDS.draft}`]: { status: 200, body: toJson(DRAFT_EXPENSE) },
    [`POST expenses/${EXPENSE_IDS.recorded}/correction`]: { status: 200, body: toJson(RECORDED_EXPENSE) }
};

const meta: Meta<ExpenseFormComponent> = {
    title: 'Bookkeeping/Expense form',
    component: ExpenseFormComponent,
    render: args => ({ props: args, template: '<ngx-expense-form class="max-w-3xl" [expense]="expense" [correcting]="correcting" />' })
};
export default meta;

type Story = StoryObj<ExpenseFormComponent>;

// a new expense, whose VAT follows its net until the document states another.
export const Default: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend(SAVED)]
};

// a draft with its receipt.
export const Draft: Story = {
    args: { expense: DRAFT_EXPENSE },
    decorators: [BookkeepingStoryUtilities.provideBackend(SAVED)]
};

// a recorded expense with two rates, corrected by the one the form states.
export const Correcting: Story = {
    args: { expense: RECORDED_EXPENSE, correcting: true },
    decorators: [BookkeepingStoryUtilities.provideBackend(SAVED)]
};

// saving shows the message of the api.
export const Refused: Story = {
    args: { expense: DRAFT_EXPENSE },
    decorators: [BookkeepingStoryUtilities.provideBackend({ [`PUT expenses/${EXPENSE_IDS.draft}`]: { status: 409, body: CLOSED } })]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'GET accounts': { status: 503 } })]
};