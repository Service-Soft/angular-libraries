import { Meta, StoryObj } from '@storybook/angular';

import { BankStoryUtilities } from '../fixtures/bank-story.utilities';
import { BANK_BASE_URL } from '../fixtures/bank.fixtures';
import { BankAccountsComponent } from './bank-accounts.component';

const meta: Meta<BankAccountsComponent> = {
    title: 'Bank/Accounts',
    component: BankAccountsComponent,
    render: () => ({ template: '<ngx-bank-accounts class="max-w-4xl" />' })
};
export default meta;

type Story = StoryObj<BankAccountsComponent>;

export const Default: Story = {
    decorators: [BankStoryUtilities.provideBackend()]
};

export const NoAccounts: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] } })]
};

export const LoadingFailed: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 503 } })]
};