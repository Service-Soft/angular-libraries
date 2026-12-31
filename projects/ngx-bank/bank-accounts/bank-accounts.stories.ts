import { Meta, StoryObj } from '@storybook/angular';
import { FakeAnswer } from 'testing/http';

import { BankStoryUtilities } from '../fixtures/bank-story.utilities';
import { ACCOUNTS_ONE_IN_USE, BANK_BASE_URL, toJson } from '../fixtures/bank.fixtures';
import { BankAccountsComponent } from './bank-accounts.component';

const meta: Meta<BankAccountsComponent> = {
    title: 'Bank/Accounts',
    component: BankAccountsComponent,
    render: () => ({ template: '<ngx-bank-accounts class="max-w-4xl" />' })
};
export default meta;

// the reserve account is closed, so only the business account is in use.
const ONE_ACCOUNT_IN_USE: Record<string, FakeAnswer> = {
    [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson(ACCOUNTS_ONE_IN_USE) }
};

type Story = StoryObj<BankAccountsComponent>;

export const Default: Story = {
    decorators: [BankStoryUtilities.provideBackend()]
};

// the reserve account is closed, which its row opens again.
export const WithClosedAccount: Story = {
    decorators: [BankStoryUtilities.provideBackend(ONE_ACCOUNT_IN_USE)]
};

export const NoAccounts: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] } })]
};

export const LoadingFailed: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 503 } })]
};