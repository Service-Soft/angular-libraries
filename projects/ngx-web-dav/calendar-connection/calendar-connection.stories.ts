import { Meta, StoryObj } from '@storybook/angular';

import { WebDavStoryUtilities } from '../fixtures/web-dav-story.utilities';
import { CALENDAR_CONNECTION, CALENDAR_PATH, PAUSED_CALENDAR_CONNECTION, WEB_DAV_PASSWORD } from '../fixtures/web-dav.fixtures';
import { CalendarConnectionComponent } from './calendar-connection.component';

const meta: Meta<CalendarConnectionComponent> = {
    title: 'WebDAV/Calendar connection',
    component: CalendarConnectionComponent,
    render: () => ({ template: '<ngx-web-dav-calendar-connection class="max-w-3xl" />' })
};
export default meta;

type Story = StoryObj<CalendarConnectionComponent>;

// connects a calendar in a dialog. The server has calendars/ada/personal, and accepts only `app-password`.
export const NoConnection: Story = {
    decorators: [WebDavStoryUtilities.provideCalendarConnectionBackend({ password: WEB_DAV_PASSWORD })]
};

// tests, changes and removes the connection, which works.
export const Connected: Story = {
    decorators: [WebDavStoryUtilities.provideCalendarConnectionBackend({ connection: CALENDAR_CONNECTION })]
};

// paused since the calendar was missing, which is back on the server, so a test resumes it.
export const Paused: Story = {
    decorators: [WebDavStoryUtilities.provideCalendarConnectionBackend({ connection: PAUSED_CALENDAR_CONNECTION })]
};

// the calendar is still missing on the server, so a test shows what it found.
export const TestFails: Story = {
    decorators: [
        WebDavStoryUtilities.provideCalendarConnectionBackend({
            connection: PAUSED_CALENDAR_CONNECTION,
            calendarPaths: [`${CALENDAR_PATH}-renamed`]
        })
    ]
};

export const Loading: Story = {
    decorators: [WebDavStoryUtilities.provideCalendarConnectionBackend({ loading: true })]
};

export const LoadingFailed: Story = {
    decorators: [WebDavStoryUtilities.provideCalendarConnectionBackend({ unavailable: true })]
};