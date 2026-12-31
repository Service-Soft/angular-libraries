import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';
import { ProjectWithSummaryModel } from 'zibri-contract';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsStoryUtilities } from '../fixtures/projects-story.utilities';
import { IDS, LISTED_WEBSITE, PROJECTS_BASE_URL } from '../fixtures/projects.fixtures';
import { ProjectsComponent } from './projects.component';

const meta: Meta<ProjectsComponent> = {
    title: 'Projects/Projects',
    component: ProjectsComponent,
    render: args => ({
        props: args,
        template: '<ngx-projects class="max-w-5xl" [parentId]="parentId" [canWrite]="canWrite" [canManage]="canManage" />'
    })
};
export default meta;

type Story = StoryObj<ProjectsComponent>;

// eslint-disable-next-line unicorn/no-null -- the api answers null to a user who doesn't manage projects
const GUEST_WEBSITE: ProjectWithSummaryModel = { ...LISTED_WEBSITE, shareCount: null };

export const Editor: Story = {
    args: { canWrite: true, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

// the dialog that creates a project, the form of ngx-entity, which offers the projects that aren't archived as parents
export const Create: Story = {
    args: { canWrite: true, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend()],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button', 'Create a project')).click();
    }
};

export const Archived: Story = {
    args: { canWrite: true, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend()],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button', 'Archived')).click();
    }
};

// the page of the projects directly below a project
export const SubProjects: Story = {
    args: { parentId: IDS.internal, canWrite: true, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

// a guest sees the project shared with them at the top, as they don't see the ones above it, and not who else it is
// shared with
export const Guest: Story = {
    args: { canWrite: false, canManage: false },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            access: { role: 'commenter', fullAccess: false },
            answers: { [`GET ${PROJECTS_BASE_URL}?includeArchived=true`]: ProjectsBackendUtilities.getPage([GUEST_WEBSITE]) }
        })
    ]
};

export const Empty: Story = {
    args: { canWrite: true, canManage: true },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: {
                [`GET ${PROJECTS_BASE_URL}?includeArchived=true`]: ProjectsBackendUtilities.getPage([])
            }
        })
    ]
};

export const LoadingFailed: Story = {
    args: { canWrite: true, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend({ answers: { [`GET ${PROJECTS_BASE_URL}?includeArchived=true`]: { status: 503 } } })]
};