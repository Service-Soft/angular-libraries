import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorResponseBody, JournalEntryPageModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { createGoodsAbroadPage, DELIVERY_PROOF, ENTRY_IDS, ENTRY_PAGE_2026, INVOICE_REVERSAL, ORDER_RECEIPT, VAT_SETTINGS } from '../fixtures/bookkeeping.fixtures';
import { JournalComponent } from './journal.component';

const JOURNAL: string = 'GET entries';

const meta: Meta<JournalComponent> = {
    title: 'Bookkeeping/Journal',
    component: JournalComponent,
    render: () => ({ template: '<ngx-journal class="max-w-4xl" canPost />' })
};
export default meta;

type Story = StoryObj<JournalComponent>;

// "New entry" opens the form that posts an entry, which says why an unbalanced one isn't posted. Reversing an entry
// opens the form of its day and reason, and posts the reversal.
export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [JOURNAL]: BookkeepingStoryUtilities.getAnswer(ENTRY_PAGE_2026),
            'POST entries': BookkeepingStoryUtilities.getAnswer(INVOICE_REVERSAL),
            [`POST entries/${ENTRY_IDS.invoice}/reversal`]: BookkeepingStoryUtilities.getAnswer(INVOICE_REVERSAL)
        })
    ]
};

// goods that went to another EU country, whose entry asks for the proof that they arrived. The order of the customer
// isn't one.
export const MissingDeliveryProof: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({ [JOURNAL]: BookkeepingStoryUtilities.getAnswer(createGoodsAbroadPage([ORDER_RECEIPT])) })
    ]
};

// the same entry with the confirmation of the customer.
export const DeliveryProof: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [JOURNAL]: BookkeepingStoryUtilities.getAnswer(createGoodsAbroadPage([ORDER_RECEIPT, DELIVERY_PROOF]))
        })
    ]
};

// the form that posts an entry, with its two empty lines.
export const NewEntry: Story = {
    decorators: Default.decorators,
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button', 'New entry')).click();
        await DomTestingUtilities.waitForElement(document, 'dialog[open] ngx-entity-form-array ui-data-list');
    }
};

// the form that posts an entry in books with a VAT method, which asks what it means for the VAT once its lines need it,
// like revenue on 8400 and VAT on 1776.
export const NewEntryWithVat: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET settings': BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS),
            [JOURNAL]: BookkeepingStoryUtilities.getAnswer(ENTRY_PAGE_2026),
            'POST entries': BookkeepingStoryUtilities.getAnswer(INVOICE_REVERSAL)
        })
    ],
    play: NewEntry.play
};

// the form that reverses the invoice.
export const Reversal: Story = {
    decorators: Default.decorators,
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button[aria-label="Reverse entry 4"]')).click();
        await DomTestingUtilities.waitForElement(document, 'dialog[open] input[name="text"]');
    }
};

const CLOSED_MESSAGE: string = 'The posting day 2025-12-31 falls into the closed fiscal year 2025. Post into an open fiscal year.';

const CLOSED: ErrorResponseBody = { status: 409, name: 'ConflictError', message: CLOSED_MESSAGE, paragraphs: [CLOSED_MESSAGE] };

// posting an entry, and reversing one, shows the refusal of the api in the error dialog, and the form stays open.
export const Refused: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [JOURNAL]: BookkeepingStoryUtilities.getAnswer(ENTRY_PAGE_2026),
            'POST entries': { status: 409, body: CLOSED },
            [`POST entries/${ENTRY_IDS.invoice}/reversal`]: { status: 409, body: CLOSED }
        })
    ]
};

// more entries than a page holds, which the api answers a page at a time. The invoice is reversed by an entry on a
// later page, so it says that it is reversed and offers no reversal.
const PAGE_OF_MANY: JournalEntryPageModel = {
    ...ENTRY_PAGE_2026,
    items: ENTRY_PAGE_2026.items.map(details => {
        return details.entry.id === ENTRY_IDS.invoice ? { ...details, reversedByEntryId: ENTRY_IDS.invoiceReversal } : details;
    }),
    totalAmount: 64
};

export const Pages: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [JOURNAL]: BookkeepingStoryUtilities.getAnswer(PAGE_OF_MANY) })]
};

const NO_ENTRIES: JournalEntryPageModel = { items: [], totalAmount: 0, debit: '0', credit: '0' };

export const NoEntries: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [JOURNAL]: BookkeepingStoryUtilities.getAnswer(NO_ENTRIES) })]
};

// the calendar year of today, while no fiscal year holds it, with the button that posts an entry: the api decides
// whether it can be posted.
export const NoFiscalYears: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET fiscal-years': BookkeepingStoryUtilities.getAnswer([]),
            [JOURNAL]: BookkeepingStoryUtilities.getAnswer(NO_ENTRIES)
        })
    ]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [JOURNAL]: { status: 503 } })]
};