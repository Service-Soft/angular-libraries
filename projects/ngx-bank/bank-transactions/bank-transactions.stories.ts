import { InputDateRange } from '@service-soft/ui/input-date-range';
import { Meta, StoryObj } from '@storybook/angular';

import { BankStoryUtilities } from '../fixtures/bank-story.utilities';
import { BANK_BASE_URL, toJson, TRANSACTION_DETAILS } from '../fixtures/bank.fixtures';
import { BankTransactionsComponent } from './bank-transactions.component';

// the month of the fixtures, whatever month it is.
const NOVEMBER: InputDateRange = { start: new Date(2026, 10, 1), end: new Date(2026, 10, 30) };

const meta: Meta<BankTransactionsComponent> = {
    title: 'Bank/Transactions',
    component: BankTransactionsComponent,
    render: () => ({ template: '<ngx-bank-transactions class="max-w-5xl" [period]="period" />', props: { period: NOVEMBER } })
};
export default meta;

type Story = StoryObj<BankTransactionsComponent>;

// a transaction opens from the table with its matches and its matching.
export const Default: Story = {
    decorators: [BankStoryUtilities.provideBackend()]
};

// more transactions than a page holds, which the api answers a page at a time.
export const Pages: Story = {
    decorators: [
        BankStoryUtilities.provideBackend({
            [`GET ${BANK_BASE_URL}/transactions`]: { status: 200, body: toJson({ items: TRANSACTION_DETAILS, totalAmount: 86 }) }
        })
    ]
};

export const NoAccounts: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] } })]
};

export const LoadingFailed: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/transactions`]: { status: 503 } })]
};