import { Meta, StoryObj } from '@storybook/angular';
import { FakeAnswer } from 'testing/http';
import { VatQuestionModel, VatStatementProblem } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { CORRECTED_INVOICE, CORRECTION_EXPENSE, ENTRIES, ENTRY_IDS, EXPENSE_IDS, GOODS_INPUT_TAX_PROPOSAL, INPUT_TAX_OBJECT_IDS, INPUT_TAX_OBJECTS, INPUT_TAX_QUESTIONS, INVOICE_CORRECTION_ABROAD, INVOICE_CORRECTION_PREVIEW, INVOICE_CORRECTION_WITHOUT_VAT, LICENSE_EXPENSE, LONG_HOSTING_EXPENSE, MACHINE_ASSET, MACHINE_INPUT_TAX, MACHINE_INPUT_TAX_PROPOSAL, PHONE_EXPENSE, RECORDED_EXPENSE, REPLACED_EXPENSE, REPLACING_INVOICE_ID, TAXED_FOREIGN_EXPENSE, VAN_INPUT_TAX, VAT_CONTINUITY_QUESTION, VAT_EU_QUESTION, VAT_EU_TAXED_QUESTION, VAT_EXCHANGE_RATE_QUESTION, VAT_INVOICE_KINDS, VAT_INVOICE_SALE_QUESTION, VAT_NUMBER_CHECK, VAT_NUMBER_QUESTIONS, VAT_QUESTIONS, VAT_REPLACEMENT, VAT_SALE_NUMBER, VAT_SALE_NUMBER_QUESTIONS, VAT_SETTINGS, VAT_STATEMENT_QUESTIONS, VAT_TAXED_QUESTION, VAT_UNCLEAR_SALE_QUESTION } from '../fixtures/bookkeeping.fixtures';
import { VatQuestionsComponent } from './vat-questions.component';

const SETTINGS_ROUTE: string = 'GET settings';

const QUESTIONS: string = 'GET vat-questions';

const meta: Meta<VatQuestionsComponent> = {
    title: 'Bookkeeping/VAT questions',
    component: VatQuestionsComponent,
    render: args => ({ props: args, template: '<ngx-vat-questions class="max-w-3xl" [canAnswer]="canAnswer" [canManageExpenses]="canManageExpenses" />' }),
    args: { canAnswer: true, canManageExpenses: true }
};
export default meta;

type Story = StoryObj<VatQuestionsComponent>;

function provideQuestions(
    questions: VatQuestionModel[],
    others: Record<string, FakeAnswer> = {}
): ReturnType<typeof BookkeepingStoryUtilities.provideBackend> {
    return BookkeepingStoryUtilities.provideBackend({
        [SETTINGS_ROUTE]: BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS),
        [QUESTIONS]: BookkeepingStoryUtilities.getAnswer(questions),
        [`GET entries/${ENTRY_IDS.invoice}`]: BookkeepingStoryUtilities.getAnswer(ENTRIES.find(({ entry }) => entry.id === ENTRY_IDS.invoice)),
        [`GET expenses/${EXPENSE_IDS.recorded}`]: BookkeepingStoryUtilities.getAnswer(RECORDED_EXPENSE),
        [`GET expenses/${EXPENSE_IDS.phone}`]: BookkeepingStoryUtilities.getAnswer(PHONE_EXPENSE),
        [`GET expenses/${EXPENSE_IDS.license}`]: BookkeepingStoryUtilities.getAnswer(LICENSE_EXPENSE),
        [`GET expenses/${LONG_HOSTING_EXPENSE.id}`]: BookkeepingStoryUtilities.getAnswer(LONG_HOSTING_EXPENSE),
        [`GET expenses/${TAXED_FOREIGN_EXPENSE.id}`]: BookkeepingStoryUtilities.getAnswer(TAXED_FOREIGN_EXPENSE),
        'GET vat-purchase-question?rate=19': BookkeepingStoryUtilities.getAnswer(VAT_EU_TAXED_QUESTION),
        [`PUT expenses/${LONG_HOSTING_EXPENSE.id}/vat-answer`]: BookkeepingStoryUtilities.getAnswer(LONG_HOSTING_EXPENSE),
        [`PUT expenses/${TAXED_FOREIGN_EXPENSE.id}/vat-answer`]: BookkeepingStoryUtilities.getAnswer(TAXED_FOREIGN_EXPENSE),
        'GET expenses': BookkeepingStoryUtilities.getAnswer({ items: [LICENSE_EXPENSE], totalAmount: 1 }),
        'GET vat-purchase-question': BookkeepingStoryUtilities.getAnswer(VAT_EU_QUESTION),
        [`POST entries/${ENTRY_IDS.invoice}/vat-records`]: BookkeepingStoryUtilities.getAnswer(ENTRIES.at(-1)),
        [`PUT expenses/${EXPENSE_IDS.recorded}/vat-answer`]: BookkeepingStoryUtilities.getAnswer(RECORDED_EXPENSE),
        [`PUT expenses/${EXPENSE_IDS.phone}/vat-answer`]: BookkeepingStoryUtilities.getAnswer(PHONE_EXPENSE),
        [`PUT expenses/${EXPENSE_IDS.license}/vat-answer`]: BookkeepingStoryUtilities.getAnswer(LICENSE_EXPENSE),
        [`PUT invoices/${REPLACING_INVOICE_ID}/vat-replacement`]: BookkeepingStoryUtilities.getAnswer(VAT_REPLACEMENT),
        ...Object.fromEntries(VAT_STATEMENT_QUESTIONS.flatMap(({ invoiceId, statementProblem }) => [
            [
                `POST invoices/${invoiceId}/vat-correction-preview`,
                BookkeepingStoryUtilities.getAnswer(statementProblem === VatStatementProblem.VAT_STATED
                    ? INVOICE_CORRECTION_WITHOUT_VAT
                    : INVOICE_CORRECTION_PREVIEW)
            ],
            [`POST invoices/${invoiceId}/vat-correction`, BookkeepingStoryUtilities.getAnswer(CORRECTED_INVOICE)]
        ])),
        [`GET expenses/${EXPENSE_IDS.corrected}`]: BookkeepingStoryUtilities.getAnswer(REPLACED_EXPENSE),
        [`GET expenses/${EXPENSE_IDS.correction}`]: BookkeepingStoryUtilities.getAnswer(CORRECTION_EXPENSE),
        [`GET fixed-assets/${MACHINE_ASSET.id}`]: BookkeepingStoryUtilities.getAnswer(MACHINE_ASSET),
        'GET input-tax-objects': BookkeepingStoryUtilities.getAnswer(INPUT_TAX_OBJECTS),
        [`GET input-tax-objects/proposal?fixedAssetId=${MACHINE_ASSET.id}`]: BookkeepingStoryUtilities.getAnswer(MACHINE_INPUT_TAX_PROPOSAL),
        'GET input-tax-objects/proposal': BookkeepingStoryUtilities.getAnswer(GOODS_INPUT_TAX_PROPOSAL),
        'POST input-tax-objects': BookkeepingStoryUtilities.getAnswer(MACHINE_INPUT_TAX),
        [`PUT input-tax-objects/${INPUT_TAX_OBJECT_IDS.van}`]: BookkeepingStoryUtilities.getAnswer(VAN_INPUT_TAX),
        ...others
    });
}

// one of each kind. The fake backend answers the same questions again after an answer, unlike the api.
export const Default: Story = { decorators: [provideQuestions([...VAT_QUESTIONS, VAT_EXCHANGE_RATE_QUESTION])] };

// what the VAT of a supplier from abroad is, and how something of more than a year was supplied.
export const ServicesFromAbroad: Story = {
    name: 'Services from abroad',
    decorators: [provideQuestions([VAT_TAXED_QUESTION, VAT_CONTINUITY_QUESTION])]
};

// an invoice without VAT that doesn't say what was sold, and one whose VAT is corrected to that of a customer abroad.
export const CustomersAbroad: Story = {
    name: 'Customers abroad',
    decorators: [
        provideQuestions([VAT_UNCLEAR_SALE_QUESTION, ...VAT_STATEMENT_QUESTIONS.slice(0, 1)], {
            [`GET invoices/${VAT_UNCLEAR_SALE_QUESTION.invoiceId}/vat-sale-question`]: BookkeepingStoryUtilities.getAnswer(VAT_INVOICE_SALE_QUESTION),
            [`PUT invoices/${VAT_UNCLEAR_SALE_QUESTION.invoiceId}/vat-sale-answer`]: BookkeepingStoryUtilities.getAnswer(VAT_INVOICE_KINDS),
            [`POST invoices/${VAT_STATEMENT_QUESTIONS[0]?.invoiceId}/vat-correction-preview`]: BookkeepingStoryUtilities.getAnswer(INVOICE_CORRECTION_ABROAD)
        })
    ]
};

// customers whose VAT ID isn't valid: one to explain, and one that only another invoice settles.
export const InvalidVatNumbers: Story = {
    name: 'Invalid VAT IDs',
    decorators: [
        provideQuestions(VAT_NUMBER_QUESTIONS, {
            [`PUT vat-number-checks/${VAT_NUMBER_CHECK.id}/explanation`]: BookkeepingStoryUtilities.getAnswer(VAT_NUMBER_CHECK)
        })
    ]
};

// customers who haven't told their VAT ID yet: that of an invoice, and that of an entry posted by hand.
export const MissingVatNumbers: Story = {
    name: 'Missing VAT IDs',
    decorators: [
        provideQuestions(VAT_SALE_NUMBER_QUESTIONS, {
            [`PUT invoices/${VAT_SALE_NUMBER_QUESTIONS[0]?.invoiceId}/vat-number`]: BookkeepingStoryUtilities.getAnswer(VAT_SALE_NUMBER),
            [`PUT entries/${VAT_SALE_NUMBER_QUESTIONS[1]?.entryId}/vat-number`]: BookkeepingStoryUtilities.getAnswer(VAT_SALE_NUMBER)
        })
    ]
};

// invoices that state their VAT wrongly since a small business charges some.
export const WrongInvoices: Story = { name: 'Wrong invoices', decorators: [provideQuestions(VAT_STATEMENT_QUESTIONS)] };

// what is missing on the list of the input tax to correct, and what its expense was corrected of.
export const InputTaxToCorrect: Story = { name: 'Input tax to correct', decorators: [provideQuestions(INPUT_TAX_QUESTIONS)] };

export const ReadOnly: Story = { args: { canAnswer: false, canManageExpenses: false }, decorators: [provideQuestions(VAT_QUESTIONS)] };

const MANY_QUESTIONS: VatQuestionModel[] = Array.from({ length: 24 }, (_, index) => ({
    kind: VAT_QUESTIONS[3]?.kind ?? VAT_QUESTIONS[0].kind,
    // eslint-disable-next-line unicorn/no-null -- the api answers null for what a question isn't about
    entryId: null,
    // eslint-disable-next-line unicorn/no-null -- the api answers null for what a question isn't about
    accountId: null,
    // eslint-disable-next-line unicorn/no-null -- the api answers null for what a question isn't about
    expenseId: null,
    invoiceId: `invoice-${index + 1}`,
    replaceableInvoiceNumbers: ['RE-2026-0001'],
    // eslint-disable-next-line unicorn/no-null -- the api answers null for what a question isn't about
    statementProblem: null,
    // eslint-disable-next-line unicorn/no-null -- the api answers null for what a question isn't about
    rate: null,
    message: `The invoice RE-2026-${String(index + 10).padStart(4, '0')} may be issued in place of a cancelled one: RE-2026-0001.`
}));

export const Pages: Story = { decorators: [provideQuestions(MANY_QUESTIONS)] };

export const NoQuestions: Story = { name: 'No questions', decorators: [provideQuestions([])] };

export const LoadingFailed: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [SETTINGS_ROUTE]: BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS),
            [QUESTIONS]: { status: 503 }
        })
    ]
};