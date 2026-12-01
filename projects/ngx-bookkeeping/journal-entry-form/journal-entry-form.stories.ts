import { Meta, StoryObj } from '@storybook/angular';
import { ErrorResponseBody } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { INVOICE_REVERSAL, toJson } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryFormComponent } from './journal-entry-form.component';

const CLOSED_MESSAGE: string = 'The posting day 2025-12-31 falls into the closed fiscal year 2025. Post into an open fiscal year.';

const CLOSED: ErrorResponseBody = { status: 409, name: 'ConflictError', message: CLOSED_MESSAGE, paragraphs: [CLOSED_MESSAGE] };

const meta: Meta<JournalEntryFormComponent> = {
    title: 'Bookkeeping/Journal entry form',
    component: JournalEntryFormComponent,
    render: () => ({ template: '<ngx-journal-entry-form class="max-w-4xl" />' })
};
export default meta;

type Story = StoryObj<JournalEntryFormComponent>;

// a balanced entry is posted, an unbalanced one says why it isn't.
export const Default: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'POST entries': { status: 200, body: toJson(INVOICE_REVERSAL) } })]
};

// posting shows the message of the api.
export const Refused: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'POST entries': { status: 409, body: CLOSED } })]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'GET accounts': { status: 503 } })]
};
