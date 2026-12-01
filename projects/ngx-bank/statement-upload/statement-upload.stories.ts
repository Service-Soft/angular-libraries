import { Meta, StoryObj } from '@storybook/angular';

import { BankStoryUtilities } from '../fixtures/bank-story.utilities';
import { BANK_BASE_URL, IMPORT_RESULT, toJson } from '../fixtures/bank.fixtures';
import { StatementUploadComponent } from './statement-upload.component';

const meta: Meta<StatementUploadComponent> = {
    title: 'Bank/Statement upload',
    component: StatementUploadComponent,
    render: () => ({ template: '<ngx-bank-statement-upload class="max-w-4xl" />' })
};
export default meta;

type Story = StoryObj<StatementUploadComponent>;

// importing a file shows the statement of November, and the one of October imported before.
export const Default: Story = {
    decorators: [BankStoryUtilities.provideBackend({ [`POST ${BANK_BASE_URL}/statements`]: { status: 200, body: toJson(IMPORT_RESULT) } })]
};