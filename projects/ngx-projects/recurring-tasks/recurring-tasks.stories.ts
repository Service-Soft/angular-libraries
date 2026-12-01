import { Meta, StoryObj } from '@storybook/angular';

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