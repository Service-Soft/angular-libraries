import { Meta, StoryObj } from '@storybook/angular';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { ACCOUNT_IDS, BANK_LEDGER_2026 } from '../fixtures/bookkeeping.fixtures';
import { LedgerComponent } from './ledger.component';

const LEDGER: string = 'GET reports/ledger';

const meta: Meta<LedgerComponent> = {
    title: 'Bookkeeping/Ledger',
    component: LedgerComponent,
    decorators: [BookkeepingStoryUtilities.provideBackend({ [LEDGER]: BookkeepingStoryUtilities.getAnswer(BANK_LEDGER_2026) })]
};
export default meta;

type Story = StoryObj<LedgerComponent>;

export const Default: Story = {
    render: () => ({ template: `<ngx-ledger class="max-w-4xl" accountId="${ACCOUNT_IDS.bank}" />` })
};

export const NoAccount: Story = {
    render: () => ({ template: '<ngx-ledger class="max-w-4xl" />' })
};

export const NoLines: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [LEDGER]: BookkeepingStoryUtilities.getAnswer({ ...BANK_LEDGER_2026, lines: [] })
        })
    ],
    render: () => ({ template: `<ngx-ledger class="max-w-4xl" accountId="${ACCOUNT_IDS.bank}" />` })
};