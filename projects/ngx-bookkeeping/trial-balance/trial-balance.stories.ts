import { Meta, StoryObj } from '@storybook/angular';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { TRIAL_BALANCE_2026 } from '../fixtures/bookkeeping.fixtures';
import { TrialBalanceComponent } from './trial-balance.component';

const TRIAL_BALANCE: string = 'GET reports/trial-balance';

const meta: Meta<TrialBalanceComponent> = {
    title: 'Bookkeeping/Trial balance',
    component: TrialBalanceComponent,
    render: () => ({ template: '<ngx-trial-balance class="max-w-4xl" />' })
};
export default meta;

type Story = StoryObj<TrialBalanceComponent>;

export const Default: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [TRIAL_BALANCE]: BookkeepingStoryUtilities.getAnswer(TRIAL_BALANCE_2026) })]
};

export const NothingBooked: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [TRIAL_BALANCE]: BookkeepingStoryUtilities.getAnswer({
                ...TRIAL_BALANCE_2026,
                rows: [],
                debit: '0',
                credit: '0',
                debitBalances: '0',
                creditBalances: '0'
            })
        })
    ]
};
