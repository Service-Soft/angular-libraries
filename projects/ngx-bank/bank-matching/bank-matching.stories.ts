import { Meta, StoryObj } from '@storybook/angular';

import { BankStoryUtilities } from '../fixtures/bank-story.utilities';
import { CAPITAL, INVOICE_PAYMENT, PARTIAL_PAYMENT, SHORT_PAYMENT } from '../fixtures/bank.fixtures';
import { BankMatchingComponent } from './bank-matching.component';

const meta: Meta<BankMatchingComponent> = {
    title: 'Bank/Matching',
    component: BankMatchingComponent,
    decorators: [BankStoryUtilities.provideBackend()],
    render: args => ({ template: '<ngx-bank-matching class="max-w-4xl" [transaction]="transaction" />', props: args })
};
export default meta;

type Story = StoryObj<BankMatchingComponent>;

// the payment of an invoice, which the api suggests matching with it. Its review opens below the suggestion.
export const Default: Story = {
    args: { transaction: INVOICE_PAYMENT }
};

// a deposit of share capital, which a person always confirms.
export const AccountSuggestion: Story = {
    args: { transaction: CAPITAL }
};

// the rest of a payment matched in part, whose suggestion accepts a cent of the invoice as paid.
export const PaymentDifference: Story = {
    args: { transaction: PARTIAL_PAYMENT }
};

// a payment matched in full, with nothing left to match.
export const MatchedInFull: Story = {
    args: { transaction: SHORT_PAYMENT }
};
