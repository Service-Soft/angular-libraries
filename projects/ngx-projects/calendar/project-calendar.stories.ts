import { Meta, StoryObj } from '@storybook/angular';

import { WEB_DAV_CONNECTIONS } from '../../ngx-web-dav/fixtures/web-dav.fixtures';
import { ProjectsStoryUtilities } from '../fixtures/projects-story.utilities';
import { IDS, PROJECTS_BASE_URL, WEBSITE_CALENDAR } from '../fixtures/projects.fixtures';
import { ProjectCalendarComponent } from './project-calendar.component';

const meta: Meta<ProjectCalendarComponent> = {
    title: 'Projects/Calendar',
    component: ProjectCalendarComponent,
    render: args => ({
        props: args,
        template: '<ngx-project-calendar class="max-w-3xl" [projectId]="projectId" [canManage]="canManage" />'
    })
};
export default meta;

type Story = StoryObj<ProjectCalendarComponent>;

export const Project: Story = {
    args: { projectId: IDS.website, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend({ webDavConnections: WEB_DAV_CONNECTIONS })]
};

export const ProjectReadOnly: Story = {
    args: { projectId: IDS.website, canManage: false },
    decorators: [ProjectsStoryUtilities.provideBackend({ webDavConnections: WEB_DAV_CONNECTIONS })]
};

/**
 * A project writing the due dates of its tasks into a calendar of its own, on another server than the one above.
 */
export const ProjectOwnCalendar: Story = {
    args: { projectId: IDS.website, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend({
        webDavConnections: WEB_DAV_CONNECTIONS,
        answers: {
            [`GET ${PROJECTS_BASE_URL}/${IDS.website}/calendar`]: {
                status: 200,
                body: {
                    ...WEBSITE_CALENDAR,
                    own: { ...WEBSITE_CALENDAR.own, calendarSync: { target: { connectionId: IDS.officeServer, calendarPath: 'calendars/agency/website' } } },
                    effective: { ...WEBSITE_CALENDAR.effective, calendarSync: { connectionId: IDS.officeServer, calendarPath: 'calendars/agency/website' } }
                }
            }
        }
    })]
};

/**
 * An app that writes the due dates into no calendar, and has no routes of WebDAV connections.
 */
export const ProjectWithoutConnections: Story = {
    args: { projectId: IDS.website, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend()]
};

export const Tenant: Story = {
    args: { projectId: undefined, canManage: true },
    decorators: [ProjectsStoryUtilities.provideBackend({ webDavConnections: WEB_DAV_CONNECTIONS })]
};
