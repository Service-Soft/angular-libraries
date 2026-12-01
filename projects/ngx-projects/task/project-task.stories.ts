import { Meta, StoryObj } from '@storybook/angular';

import { ProjectsStoryUtilities } from '../fixtures/projects-story.utilities';
import { IDS, PROJECTS_BASE_URL, QUESTION } from '../fixtures/projects.fixtures';
import { ProjectTaskComponent } from './project-task.component';

const meta: Meta<ProjectTaskComponent> = {
    title: 'Projects/Task',
    component: ProjectTaskComponent,
    render: args => ({
        props: { ...args, taskId: args.taskId ?? IDS.texts },
        template: '<ngx-project-task class="max-w-4xl" [taskId]="taskId" [userId]="userId" />'
    })
};
export default meta;

type Story = StoryObj<ProjectTaskComponent>;

export const Editor: Story = {
    args: { userId: IDS.jane },
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

export const GuestCommenter: Story = {
    args: { userId: IDS.grace },
    decorators: [ProjectsStoryUtilities.provideBackend({ access: { role: 'commenter', fullAccess: false } })]
};

export const GuestViewer: Story = {
    args: { userId: IDS.grace },
    decorators: [ProjectsStoryUtilities.provideBackend({ access: { role: 'viewer', fullAccess: false } })]
};

export const CommentArrivingLive: Story = {
    args: { userId: IDS.jane },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            changes: [
                {
                    type: 'comment-created',
                    projectId: IDS.website,
                    comment: {
                        ...QUESTION,
                        id: 'f6000000-0000-4000-8000-000000000009',
                        text: 'Great, thank you!',
                        createdAt: '2026-11-25T08:00:00.000Z'
                    }
                }
            ]
        })
    ]
};

export const WithoutComments: Story = {
    args: { userId: IDS.jane, taskId: IDS.photos },
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

export const LoadingFailed: Story = {
    decorators: [ProjectsStoryUtilities.provideBackend({ answers: { [`GET ${PROJECTS_BASE_URL}/tasks/${IDS.texts}`]: { status: 503 } } })]
};