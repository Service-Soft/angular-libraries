import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsStoryUtilities } from '../fixtures/projects-story.utilities';
import { HOSTING, IDS, PHOTOS, PRIVACY, PROJECTS_BASE_URL, TEXTS } from '../fixtures/projects.fixtures';
import { ProjectTasksComponent } from './project-tasks.component';

const TASKS_URL: string = `${PROJECTS_BASE_URL}/tasks`;

const meta: Meta<ProjectTasksComponent> = {
    title: 'Projects/Tasks',
    component: ProjectTasksComponent,
    render: args => ({
        props: args,
        template: `<ngx-project-tasks
            class="max-w-4xl"
            [assigneeId]="assigneeId"
            [label]="label"
            [compact]="compact"
            [pageSize]="pageSize"
        />`
    })
};
export default meta;

type Story = StoryObj<ProjectTasksComponent>;

/**
 * The open tasks assigned to the user, the soonest due first, one of them overdue.
 */
export const MyTasks: Story = {
    args: { assigneeId: IDS.jane, label: 'My tasks', compact: false, pageSize: undefined },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: { [`GET ${TASKS_URL}`]: ProjectsBackendUtilities.getPage([PRIVACY, TEXTS]) }
        })
    ]
};

/**
 * The open tasks of everybody, on more than one page.
 */
export const AllTasks: Story = {
    args: { assigneeId: undefined, label: undefined, compact: false, pageSize: 3 },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: { [`GET ${TASKS_URL}`]: { status: 200, body: { items: [PRIVACY, TEXTS, PHOTOS], totalAmount: 5 } } }
        })
    ]
};

/**
 * The tasks with the done ones, as the user removed the filter of the open ones, each with its status.
 */
export const WithDone: Story = {
    args: { assigneeId: undefined, label: undefined, compact: false, pageSize: undefined },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: {
                [`GET ${TASKS_URL}`]: ProjectsBackendUtilities.getPage([PRIVACY, TEXTS, HOSTING]),
                [`GET ${TASKS_URL}?done=false`]: ProjectsBackendUtilities.getPage([PRIVACY, TEXTS])
            }
        })
    ],
    // the filter of the open ones is a badge below the table, once the tasks loaded
    play: async ({ canvasElement }) => {
        const selector: string = 'ui-table-footer button[aria-label^="Remove filter"]';
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, selector)).click();
    }
};

/**
 * The first page alone, without heading, filters and pages, like on a dashboard.
 */
export const Compact: Story = {
    args: { assigneeId: IDS.jane, label: 'My tasks', compact: true, pageSize: 3 },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: { [`GET ${TASKS_URL}`]: { status: 200, body: { items: [PRIVACY, TEXTS, PHOTOS], totalAmount: 7 } } }
        })
    ]
};

export const NoOpenTask: Story = {
    args: { assigneeId: IDS.jane, label: 'My tasks', compact: false, pageSize: undefined },
    decorators: [ProjectsStoryUtilities.provideBackend({ answers: { [`GET ${TASKS_URL}`]: ProjectsBackendUtilities.getPage([]) } })]
};

export const LoadingFailed: Story = {
    args: { assigneeId: IDS.jane, label: 'My tasks', compact: false, pageSize: undefined },
    decorators: [ProjectsStoryUtilities.provideBackend({ answers: { [`GET ${TASKS_URL}`]: { status: 503 } } })]
};