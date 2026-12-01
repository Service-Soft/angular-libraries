import { Meta, StoryObj } from '@storybook/angular';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { FISCAL_YEAR_IDS, INCOME_STATEMENT_2026, STATEMENT_FORMS_2026 } from '../fixtures/bookkeeping.fixtures';
import { IncomeStatementComponent } from './income-statement.component';

const INCOME_STATEMENT: string = 'GET reports/income-statement';

const FORMS: string = `GET fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms`;

const meta: Meta<IncomeStatementComponent> = {
    title: 'Bookkeeping/Income statement',
    component: IncomeStatementComponent,
    render: () => ({ template: '<ngx-income-statement class="max-w-3xl" />' })
};
export default meta;

type Story = StoryObj<IncomeStatementComponent>;

export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [FORMS]: BookkeepingStoryUtilities.getAnswer(STATEMENT_FORMS_2026),
            [INCOME_STATEMENT]: BookkeepingStoryUtilities.getAnswer(INCOME_STATEMENT_2026)
        })
    ]
};

export const LoadingFailed: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [FORMS]: BookkeepingStoryUtilities.getAnswer(STATEMENT_FORMS_2026),
            [INCOME_STATEMENT]: { status: 503 }
        })
    ]
};
