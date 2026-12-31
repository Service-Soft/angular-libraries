import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';

import { ProjectsStoryUtilities } from '../fixtures/projects-story.utilities';
import { IDS, PROJECTS_BASE_URL } from '../fixtures/projects.fixtures';
import { RecurringTasksComponent } from './recurring-tasks.component';

const meta: Meta<RecurringTasksComponent> = {
    title: 'Projects/Recurring tasks',
    component: RecurringTasksComponent,
    render: args => ({
        props: { ...args, projectId: IDS.website },
        template: '<ngx-project-recurring-tasks class="max-w-4xl" [projectId]="projectId" />'
    })
};
export default meta;

type Story = StoryObj<RecurringTasksComponent>;

export const Editor: Story = {
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

/**
 * The dialog that adds a recurring task, its recurrence yearly at first, with the month and the day of the month.
 */
export const Adding: Story = {
    decorators: [ProjectsStoryUtilities.provideBackend()],
    play: async ({ canvasElement }) => {
        const selector: string = 'ui-table-actions button';
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, selector)).click();
    }
};

/**
 * The dialog of a weekly recurring task, with its weekdays.
 */
export const ChangingWeekly: Story = {
    decorators: [ProjectsStoryUtilities.provideBackend()],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'tbody tr button')).click();
    }
};

export const GuestViewer: Story = {
    decorators: [ProjectsStoryUtilities.provideBackend({ access: { role: 'viewer', fullAccess: false } })]
};

export const Empty: Story = {
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: { [`GET ${PROJECTS_BASE_URL}/${IDS.website}/recurring-tasks`]: { status: 200, body: [] } }
        })
    ]
};

export const LoadingFailed: Story = {
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: { [`GET ${PROJECTS_BASE_URL}/${IDS.website}/recurring-tasks`]: { status: 503 } }
        })
    ]
};