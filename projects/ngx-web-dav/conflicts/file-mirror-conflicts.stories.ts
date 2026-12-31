import { Meta, StoryObj } from '@storybook/angular';

import { WebDavStoryUtilities } from '../fixtures/web-dav-story.utilities';
import { FileMirrorConflictsComponent } from './file-mirror-conflicts.component';

const meta: Meta<FileMirrorConflictsComponent> = {
    title: 'WebDAV/Conflicts',
    component: FileMirrorConflictsComponent,
    render: args => ({
        props: args,
        template: '<ngx-web-dav-conflicts class="max-w-4xl" [canManage]="canManage" />'
    })
};
export default meta;

type Story = StoryObj<FileMirrorConflictsComponent>;

// a file somebody changed, one somebody moved and changed, and one that is gone, each overwritten or no longer
// mirrored once asked.
export const List: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend()]
};

// lists the conflicts without the buttons that resolve them, like without `file-mirror.manage`.
export const ReadOnly: Story = {
    args: { canManage: false },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend()]
};

// two conflicts a page, so the third is on the second page.
export const Paged: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend({ config: { conflictsPageSize: 2 } })]
};

export const Empty: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend({ conflicts: [] })]
};

export const Loading: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend({ loading: true })]
};

export const LoadingFailed: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend({ unavailable: true })]
};

// the servers can't be reached, so resolving a conflict shows the message of the api in the error dialog, over the
// question.
export const ResolveRefused: Story = {
    args: { canManage: true },
    decorators: [WebDavStoryUtilities.provideFileMirrorBackend({ serverDown: true })]
};