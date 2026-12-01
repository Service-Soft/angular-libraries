import { Meta, StoryObj } from '@storybook/angular';

import { BankStoryUtilities } from '../fixtures/bank-story.utilities';
import { BANK_BASE_URL } from '../fixtures/bank.fixtures';
import { BankStatementsComponent } from './bank-statements.component';

const meta: Meta<BankStatementsComponent> = {
    title: 'Bank/Statements',
    component: BankStatementsComponent,
    render: () => ({ template: '<ngx-bank-statements class="max-w-4xl" />' })
};
export default meta;

type Story = StoryObj<BankStatementsComponent>;

// a statement opens from the table with its transactions.
export const Default: Story = {
    decorators: [BankStoryUtilities.provideBackend()]
};

export const NoAccounts: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] } })]
};

export const LoadingFailed: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`GET ${BANK_BASE_URL}/statements`]: { status: 503 } })]
};