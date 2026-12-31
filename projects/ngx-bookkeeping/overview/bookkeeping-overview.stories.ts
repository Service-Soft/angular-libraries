import { Meta, StoryObj } from '@storybook/angular';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { MONTHLY_RESULTS_2026 } from '../fixtures/bookkeeping.fixtures';
import { BookkeepingOverviewComponent } from './bookkeeping-overview.component';

const MONTHLY_RESULTS: string = 'GET reports/monthly-results';

const meta: Meta<BookkeepingOverviewComponent> = {
    title: 'Bookkeeping/Overview',
    component: BookkeepingOverviewComponent,
    render: () => ({ template: '<ngx-bookkeeping-overview class="max-w-5xl" />' })
};
export default meta;

type Story = StoryObj<BookkeepingOverviewComponent>;

export const Default: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [MONTHLY_RESULTS]: BookkeepingStoryUtilities.getAnswer(MONTHLY_RESULTS_2026) })]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [MONTHLY_RESULTS]: { status: 503 } })]
};