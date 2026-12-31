import { Meta, StoryObj } from '@storybook/angular';
import { FakeAnswer } from 'testing/http';

import { BankStoryUtilities } from '../fixtures/bank-story.utilities';
import { ACCOUNTS_ONE_IN_USE, BANK_BASE_URL, toJson } from '../fixtures/bank.fixtures';
import { BankStatementsComponent } from './bank-statements.component';

const meta: Meta<BankStatementsComponent> = {
    title: 'Bank/Statements',
    component: BankStatementsComponent,
    render: () => ({ template: '<ngx-bank-statements class="max-w-4xl" />' })
};
export default meta;

// the reserve account is closed, so only the business account is in use.
const ONE_ACCOUNT_IN_USE: Record<string, FakeAnswer> = {
    [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson(ACCOUNTS_ONE_IN_USE) }
};

type Story = StoryObj<BankStatementsComponent>;

// two accounts in use, so each statement says which it is of, and a statement opens in a dialog with its transactions.
export const Default: Story = {
    decorators: [BankStoryUtilities.provideBackend()]
};

// the reserve account is closed, so the account tells nothing apart.
export const OneAccountInUse: Story = {
    decorators: [BankStoryUtilities.provideBackend(ONE_ACCOUNT_IN_USE)]
};

export const NoAccounts: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] } })]
};

export const LoadingFailed: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/statements`]: { status: 503 } })]
};