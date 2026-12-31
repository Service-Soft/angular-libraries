import { Meta, StoryObj } from '@storybook/angular';

import { WebDavStoryUtilities } from '../fixtures/web-dav-story.utilities';
import { NEXTCLOUD_USAGES, WEB_DAV_IDS, WEB_DAV_PASSWORD } from '../fixtures/web-dav.fixtures';
import { WebDavConnectionsComponent } from './web-dav-connections.component';

const meta: Meta<WebDavConnectionsComponent> = {
    title: 'WebDAV/Connections',
    component: WebDavConnectionsComponent,
    render: args => ({
        props: args,
        template: '<ngx-web-dav-connections class="max-w-4xl" [canManage]="canManage" />'
    })
};
export default meta;

type Story = StoryObj<WebDavConnectionsComponent>;

// adds, changes and deletes connections, and every password passes the test.
export const List: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideBackend()]
};

// lists the connections without the controls that change them, like without `web-dav-connections.manage`.
export const ReadOnly: Story = {
    args: { canManage: false },
    decorators: [WebDavStoryUtilities.provideBackend()]
};

export const Empty: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideBackend({ connections: [] })]
};

export const Loading: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideBackend({ loading: true })]
};

export const LoadingFailed: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideBackend({ unavailable: true })]
};

// the server refuses every password but `app-password`, so adding a connection or changing a password shows the
// problem of the api at the password.
export const AddRefused: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideBackend({ password: WEB_DAV_PASSWORD })]
};

// deleting the Nextcloud shows every use the api names, the office server is deleted.
export const DeleteRefused: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideBackend({ usages: { [WEB_DAV_IDS.nextcloud]: NEXTCLOUD_USAGES } })]
};