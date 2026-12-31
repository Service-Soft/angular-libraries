import { Meta, StoryObj } from '@storybook/angular';

import { BankStoryUtilities } from '../fixtures/bank-story.utilities';
import { ACCOUNTS_ONE_IN_USE, BANK_BASE_URL, toJson } from '../fixtures/bank.fixtures';
import { BankBalancesComponent } from './bank-balances.component';

const meta: Meta<BankBalancesComponent> = {
    title: 'Bank/Balances',
    component: BankBalancesComponent,
    render: () => ({ template: '<ngx-bank-balances class="max-w-4xl" />' })
};
export default meta;

type Story = StoryObj<BankBalancesComponent>;

// the reserve account has no statement yet.
export const Default: Story = {
    decorators: [BankStoryUtilities.provideBackend()]
};

// the reserve account is closed, so only the business account shows.
export const WithClosedAccount: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson(ACCOUNTS_ONE_IN_USE) } })]
};

export const NoAccounts: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] } })]
};

export const LoadingFailed: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 503 } })]
};