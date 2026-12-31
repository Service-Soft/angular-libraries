import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';

import { BankStoryUtilities } from '../fixtures/bank-story.utilities';
import { BOOKKEEPING_BASE_URL, CAPITAL, CARD_PAYMENT, FEE, IDS, INVOICE_PAYMENT, PARTIAL_PAYMENT, SHORT_PAYMENT, toJson, VAT_PAYMENT_QUESTION } from '../fixtures/bank.fixtures';
import { BankMatchingComponent } from './bank-matching.component';

const meta: Meta<BankMatchingComponent> = {
    title: 'Bank/Matching',
    component: BankMatchingComponent,
    decorators: [BankStoryUtilities.provideBackend()],
    render: args => ({ template: '<ngx-bank-matching class="max-w-4xl" [transaction]="transaction" />', props: args })
};
export default meta;

type Story = StoryObj<BankMatchingComponent>;

// opens the form of a match by hand with an account chosen the api asks the VAT of
async function chooseAccount(canvasElement: HTMLElement, account: string): Promise<void> {
    (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button:not([disabled])', 'Match by hand')).click();
    await DomTestingUtilities.waitForElement(document, 'dialog[open] input[name="amount"]');
    await chooseOption('Match with', 'Account of the books');
    await chooseOption('Invoice, expense or account', account);
    await DomTestingUtilities.waitForElement(document, 'dialog[open] ngx-match-vat-field [role="combobox"]');
}

// both selects are required, which the text of their label says with a star, and an option may have a description below it
async function chooseOption(label: string, option: string): Promise<void> {
    const { id } = await DomTestingUtilities.waitForElement(document, 'dialog[open] label', `${label} *`);
    (await DomTestingUtilities.waitForElement<HTMLElement>(document, `dialog[open] [role="combobox"][aria-labelledby~="${id}"]`)).click();
    (await DomTestingUtilities.waitForElement<HTMLElement>(document, '[role="option"] span', option)).click();
}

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

// the form of a match by hand, a dialog that searches the invoices, expenses or accounts for what the user types. The
// dialogs render into the body, beside the canvas.
export const MatchByHand: Story = {
    args: { transaction: INVOICE_PAYMENT },
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button:not([disabled])', 'Match by hand')).click();
        await DomTestingUtilities.waitForElement(document, 'dialog[open] input[name="amount"]');
    }
};

// a payment booked to an account of the books, whose VAT the api asks about, with the answer given last.
export const VatOfPayment: Story = {
    args: { transaction: FEE },
    decorators: [BankStoryUtilities.provideBackend({
        [`GET ${BOOKKEEPING_BASE_URL}/vat-payment-question?accountId=${IDS.feesAccount}`]: {
            status: 200,
            body: toJson({ ...VAT_PAYMENT_QUESTION, proposedKind: 'NONE' })
        }
    })],
    play: async ({ canvasElement }) => {
        await chooseAccount(canvasElement, '4970 Bank fees');
    }
};

// one whose invoice states VAT, which needs an expense instead.
export const PaymentNeedsExpense: Story = {
    args: { transaction: FEE },
    play: async ({ canvasElement }) => {
        await chooseAccount(canvasElement, '4970 Bank fees');
        await chooseOption('Does this payment hold VAT?', 'Its invoice states VAT');
    }
};

// money received for a machine sold used, whose invoice says its VAT.
export const PaymentNeedsInvoice: Story = {
    args: { transaction: INVOICE_PAYMENT },
    play: async ({ canvasElement }) => {
        await chooseAccount(canvasElement, '8820 Assets sold');
        await chooseOption('Is this payment for something you sold?', 'Yes, something with VAT');
    }
};

// a payment by card of an expense in US dollars, with what the bank says was paid filled in.
export const ExpenseInAnotherCurrency: Story = {
    args: { transaction: CARD_PAYMENT },
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button:not([disabled])', 'Match by hand')).click();
        await DomTestingUtilities.waitForElement(document, 'dialog[open] input[name="amount"]');
        await chooseOption('Match with', 'Expense');
        await chooseOption('Invoice, expense or account', 'EC-2026-31 Example Cloud Inc.');
        await DomTestingUtilities.waitForElement(document, 'dialog[open] input[name="targetAmount"]');
    }
};

// a payment matched in full, with nothing left to match.
export const MatchedInFull: Story = {
    args: { transaction: SHORT_PAYMENT }
};