import { Meta, StoryObj } from '@storybook/angular';
import { ErrorResponseBody, VatMethod, VatMethodPreviewModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { DUE_VAT_OFFERS, REFUSED_VAT_OFFER, SETTINGS, UNORDERED_PAYMENTS, VAT_METHOD_PREVIEW, VAT_OFFERS_BY_CHOICE, VAT_SETTINGS, VAT_STATEMENT_QUESTIONS } from '../fixtures/bookkeeping.fixtures';
import { VatMethodComponent } from './vat-method.component';

const SETTINGS_ROUTE: string = 'GET settings';

const OFFERS: string = 'GET settings/vat-method-offers';

const PREVIEW: string = 'POST settings/vat-method-preview';

const SAVE: string = 'PATCH settings';

const meta: Meta<VatMethodComponent> = {
    title: 'Bookkeeping/VAT method',
    component: VatMethodComponent,
    render: args => ({ props: args, template: '<ngx-vat-method class="max-w-3xl" [canManage]="canManage" />' }),
    args: { canManage: true }
};
export default meta;

type Story = StoryObj<VatMethodComponent>;

// none is chosen yet: the dialog shows the VAT of each month by the method, before it is saved.
export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [PREVIEW]: BookkeepingStoryUtilities.getAnswer(VAT_METHOD_PREVIEW),
            [SAVE]: BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS)
        })
    ]
};

export const Chosen: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [SETTINGS_ROUTE]: BookkeepingStoryUtilities.getAnswer({
                ...VAT_SETTINGS,
                vatMethods: VAT_SETTINGS.vatMethods?.map(method => ({ ...method, before: VatMethod.NO_VAT }))
            }),
            [OFFERS]: BookkeepingStoryUtilities.getAnswer([REFUSED_VAT_OFFER]),
            [PREVIEW]: BookkeepingStoryUtilities.getAnswer({ ...VAT_METHOD_PREVIEW, questions: [] }),
            [SAVE]: BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS)
        })
    ]
};

// invoices from before the change state no VAT, and drafts and recurring ones would go on without it.
const STARTING_PREVIEW: VatMethodPreviewModel = {
    needsBefore: false,
    unorderedPayments: [],
    recordedEntries: 3,
    correctingEntries: 1,
    months: [{ month: new Date('2026-05-01T00:00:00.000Z'), outputTax: '190', inputTax: '20.4' }],
    questions: VAT_STATEMENT_QUESTIONS,
    draftIds: ['b0000001-0000-4000-8000-000000000041'],
    recurringInvoiceIds: ['b0000001-0000-4000-8000-000000000051', 'b0000001-0000-4000-8000-000000000052']
};

// a small business received more than its limit, so it charges VAT since: the dialog starts with that change, and says what
// to write to the tax office.
export const LimitExceeded: Story = {
    name: 'Limit exceeded',
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [OFFERS]: BookkeepingStoryUtilities.getAnswer(DUE_VAT_OFFERS),
            [PREVIEW]: BookkeepingStoryUtilities.getAnswer(STARTING_PREVIEW),
            [SAVE]: BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS)
        })
    ]
};

// the limit was exceeded on a day with a payment by bank and one in cash, whose order nothing says.
export const LimitExceededByOneOfSeveral: Story = {
    name: 'Limit exceeded by one of several payments',
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [OFFERS]: BookkeepingStoryUtilities.getAnswer(DUE_VAT_OFFERS),
            [PREVIEW]: BookkeepingStoryUtilities.getAnswer({ ...STARTING_PREVIEW, unorderedPayments: UNORDERED_PAYMENTS }),
            [SAVE]: BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS)
        })
    ]
};

// a small business may charge VAT by choice, which nothing asks for.
export const SmallBusiness: Story = {
    name: 'Small business',
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [OFFERS]: BookkeepingStoryUtilities.getAnswer(VAT_OFFERS_BY_CHOICE),
            [PREVIEW]: BookkeepingStoryUtilities.getAnswer({ ...STARTING_PREVIEW, recordedEntries: 0, correctingEntries: 0, months: [], questions: [] }),
            [SAVE]: BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS)
        })
    ]
};

const NEEDS_BEFORE: VatMethodPreviewModel = { ...VAT_METHOD_PREVIEW, needsBefore: true };

// the books have invoices from before the first day, so the dialog asks how their VAT was owed.
export const WithEarlierInvoices: Story = {
    name: 'With earlier invoices',
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [PREVIEW]: BookkeepingStoryUtilities.getAnswer(NEEDS_BEFORE),
            [SAVE]: BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS)
        })
    ]
};

const REFUSAL_MESSAGE: string = 'The fiscal year from 2025-01-01 to 2025-12-31 charges VAT, so the company owed VAT before 2026-01-01 as well.';

const REFUSAL: ErrorResponseBody = { status: 409, name: 'ConflictError', message: REFUSAL_MESSAGE, paragraphs: [REFUSAL_MESSAGE] };

// the api refuses the method, and the dialog says why in place of the months.
export const Refused: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({ [PREVIEW]: { status: 409, body: REFUSAL }, [SAVE]: { status: 409, body: REFUSAL } })
    ]
};

export const ReadOnly: Story = {
    args: { canManage: false },
    decorators: [BookkeepingStoryUtilities.provideBackend({ [SETTINGS_ROUTE]: BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS) })]
};

export const NoFiscalYear: Story = {
    name: 'No fiscal year',
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [SETTINGS_ROUTE]: BookkeepingStoryUtilities.getAnswer(SETTINGS),
            'GET fiscal-years': BookkeepingStoryUtilities.getAnswer([])
        })
    ]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [SETTINGS_ROUTE]: { status: 503 } })]
};