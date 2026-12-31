import { Meta, StoryObj } from '@storybook/angular';

import { WebDavStoryUtilities } from '../fixtures/web-dav-story.utilities';
import { SHARED_FOLDER_PATH, WEB_DAV_IDS } from '../fixtures/web-dav.fixtures';
import { FileMirrorShareLinkComponent } from './file-mirror-share-link.component';

const meta: Meta<FileMirrorShareLinkComponent> = {
    title: 'WebDAV/Share link',
    component: FileMirrorShareLinkComponent,
    render: args => ({
        props: args,
        template: '<ngx-web-dav-share-link class="max-w-2xl" [connectionId]="connectionId" [path]="path" [expiresOn]="expiresOn" />'
    })
};
export default meta;

type Story = StoryObj<FileMirrorShareLinkComponent>;

// shares the folder of Ada Lovelace by a link that expires at the end of January, copied and revoked once asked.
export const Folder: Story = {
    args: { connectionId: WEB_DAV_IDS.nextcloud, path: SHARED_FOLDER_PATH, expiresOn: '2027-01-31' },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend()]
};

// the office server is no Nextcloud, so sharing shows the message of the api in the error dialog.
export const NotNextcloud: Story = {
    args: { connectionId: WEB_DAV_IDS.officeServer, path: 'Reports/2026', expiresOn: undefined },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend()]
};

// the Nextcloud can't be reached, so sharing shows the message of the api in the error dialog.
export const ShareRefused: Story = {
    args: { connectionId: WEB_DAV_IDS.nextcloud, path: SHARED_FOLDER_PATH, expiresOn: undefined },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend({ serverDown: true })]
};