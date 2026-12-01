import { Meta, StoryObj } from '@storybook/angular';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsStoryUtilities } from '../fixtures/projects-story.utilities';
import { PROJECTS_BASE_URL, WEBSITE } from '../fixtures/projects.fixtures';
import { ProjectsComponent } from './projects.component';

const meta: Meta<ProjectsComponent> = {
    title: 'Projects/Projects',
    component: ProjectsComponent,
    render: args => ({ props: args, template: '<ngx-projects class="max-w-3xl" [canWrite]="canWrite" [canManage]="canManage" />' })
};
export default meta;

type Story = StoryObj<ProjectsComponent>;

export const Editor: Story = {
    args: { canWrite: true, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

// a guest sees the project shared with them at the top, as they don't see the ones above it
export const Guest: Story = {
    args: { canWrite: false, canManage: false },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            access: { role: 'commenter', fullAccess: false },
            answers: { [`GET ${PROJECTS_BASE_URL}`]: ProjectsBackendUtilities.getPage([WEBSITE]) }
        })
    ]
};

export const Empty: Story = {
    args: { canWrite: true, canManage: true },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: {
                [`GET ${PROJECTS_BASE_URL}`]: ProjectsBackendUtilities.getPage([]),
                [`GET ${PROJECTS_BASE_URL}?includeArchived=true`]: ProjectsBackendUtilities.getPage([])
            }
        })
    ]
};

export const LoadingFailed: Story = {
    args: { canWrite: true, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend({ answers: { [`GET ${PROJECTS_BASE_URL}`]: { status: 503 } } })]
};