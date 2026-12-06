import { Meta, StoryObj } from '@storybook/angular';

import { ProjectsStoryUtilities } from '../fixtures/projects-story.utilities';
import { BOARD, IDS, PHOTOS, PROJECTS_BASE_URL, TEXTS, WEBSITE } from '../fixtures/projects.fixtures';
import { ProjectBoardComponent } from './project-board.component';

const meta: Meta<ProjectBoardComponent> = {
    title: 'Projects/Board',
    component: ProjectBoardComponent,
    render: args => ({
        props: { ...args, projectId: IDS.website },
        template: '<ngx-project-board [projectId]="projectId" />'
    })
};
export default meta;

type Story = StoryObj<ProjectBoardComponent>;

export const Editor: Story = {
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

/**
 * A task open in a dialog over the board, like at `tasks/:taskId` below the route of the board.
 */
export const TaskOpen: Story = {
    render: () => ({
        props: { projectId: IDS.website, taskId: IDS.texts },
        template: '<ngx-project-board [projectId]="projectId" [taskId]="taskId" />'
    }),
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

export const GuestViewer: Story = {
    decorators: [ProjectsStoryUtilities.provideBackend({ access: { role: 'viewer', fullAccess: false } })]
};

export const LiveUpdateArriving: Story = {
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            changes: [
                { type: 'task-moved', projectId: IDS.website, task: { ...PHOTOS, columnId: IDS.doing, position: 0 } },
                {
                    type: 'task-created',
                    projectId: IDS.website,
                    task: {
                        ...TEXTS,
                        id: 'e5000000-0000-4000-8000-000000000009',
                        title: 'Translate the services pages',
                        position: 4,
                        assigneeIds: [IDS.grace],
                        labelIds: [],
                        dueOn: undefined
                    }
                }
            ]
        })
    ]
};

export const Empty: Story = {
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: {
                [`GET ${PROJECTS_BASE_URL}/${IDS.website}/board`]: { status: 200, body: { ...BOARD, columns: [], tasks: [], labels: [] } }
            }
        })
    ]
};

export const Archived: Story = {
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: {
                [`GET ${PROJECTS_BASE_URL}/${IDS.website}/board`]: {
                    status: 200,
                    body: { ...BOARD, project: { ...WEBSITE, archivedAt: '2026-11-25T10:00:00.000Z' } }
                }
            }
        })
    ]
};

export const LoadingFailed: Story = {
    decorators: [ProjectsStoryUtilities.provideBackend({ answers: { [`GET ${PROJECTS_BASE_URL}/${IDS.website}/board`]: { status: 503 } } })]
};