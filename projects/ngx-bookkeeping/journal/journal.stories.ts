import { Meta, StoryObj } from '@storybook/angular';
import { JournalEntryPageModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { ENTRY_IDS, ENTRY_PAGE_2026, INVOICE_REVERSAL } from '../fixtures/bookkeeping.fixtures';
import { JournalComponent } from './journal.component';

const JOURNAL: string = 'GET entries';

const meta: Meta<JournalComponent> = {
    title: 'Bookkeeping/Journal',
    component: JournalComponent,
    render: () => ({ template: '<ngx-journal class="max-w-4xl" />' })
};
export default meta;

type Story = StoryObj<JournalComponent>;

// reversing an entry opens the dialog of its day and reason, and posts the reversal.
export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [JOURNAL]: BookkeepingStoryUtilities.getAnswer(ENTRY_PAGE_2026),
            [`POST entries/${ENTRY_IDS.invoice}/reversal`]: BookkeepingStoryUtilities.getAnswer(INVOICE_REVERSAL)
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

export const NoFiscalYears: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'GET fiscal-years': BookkeepingStoryUtilities.getAnswer([]) })]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [JOURNAL]: { status: 503 } })]
};
