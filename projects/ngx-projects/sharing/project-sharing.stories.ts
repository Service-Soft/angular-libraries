import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';
import { ProjectUserModel } from 'zibri-contract';

import { ProjectsStoryUtilities } from '../fixtures/projects-story.utilities';
import { IDS, PROJECTS_BASE_URL } from '../fixtures/projects.fixtures';
import { ProjectSharingComponent } from './project-sharing.component';

const meta: Meta<ProjectSharingComponent> = {
    title: 'Projects/Sharing',
    component: ProjectSharingComponent,
    render: args => ({
        props: { ...args, projectId: IDS.website },
        template: '<ngx-project-sharing class="max-w-3xl" [projectId]="projectId" [members]="members" />'
    })
};
export default meta;

type Story = StoryObj<ProjectSharingComponent>;

export const Default: Story = {
    args: { members: [] },
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

const MEMBERS: ProjectUserModel[] = [
    { id: 'a1000000-0000-4000-8000-000000000004', name: 'Peter Brown', email: 'peter@customer.example' },
    { id: IDS.grace, name: 'Grace Miller', email: 'grace@customer.example' }
];

export const WithMembers: Story = {
    args: { members: MEMBERS },
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

export const ShareByEmail: Story = {
    args: { members: [] },
    decorators: [ProjectsStoryUtilities.provideBackend()],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button', 'Share by email')).click();
    }
};

export const ShareWithMember: Story = {
    args: { members: MEMBERS },
    decorators: [ProjectsStoryUtilities.provideBackend()],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button', 'Share with a member')).click();
    }
};

export const SharedWithNobody: Story = {
    args: { members: [] },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: { [`GET ${PROJECTS_BASE_URL}/${IDS.website}/shares`]: { status: 200, body: [] } }
        })
    ]
};

export const LoadingFailed: Story = {
    args: { members: [] },
    decorators: [
        ProjectsStoryUtilities.provideBackend({
            answers: { [`GET ${PROJECTS_BASE_URL}/${IDS.website}/shares`]: { status: 503 } }
        })
    ]
};