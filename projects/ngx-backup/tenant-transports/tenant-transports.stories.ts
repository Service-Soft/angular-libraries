import { Meta, StoryObj } from '@storybook/angular';

import { BackupStoryUtilities } from '../fixtures/backup-story.utilities';
import { BACKUP_TRANSPORT_IDS, BACKUP_TRANSPORT_SECRET, BACKUP_TRANSPORTS, BUCKET_BACKUPS, TAPE_TRANSPORT } from '../fixtures/backup.fixtures';
import { TenantTransportsComponent } from './tenant-transports.component';

const meta: Meta<TenantTransportsComponent> = {
    title: 'Backup/Tenant transports',
    component: TenantTransportsComponent,
    render: args => ({
        props: args,
        template: '<ngx-backup-tenant-transports class="max-w-4xl" [canManage]="canManage" />'
    })
};
export default meta;

type Story = StoryObj<TenantTransportsComponent>;

// adds, changes and removes storage of every kind, and every secret passes the test.
export const List: Story = {
    args: { canManage: true },
    decorators: [BackupStoryUtilities.provideBackend()]
};

// lists the storage without the controls that change it, like without `backup-transports.manage`.
export const ReadOnly: Story = {
    args: { canManage: false },
    decorators: [BackupStoryUtilities.provideBackend()]
};

export const Empty: Story = {
    args: { canManage: true },
    decorators: [BackupStoryUtilities.provideBackend({ transports: [] })]
};

export const Loading: Story = {
    args: { canManage: true },
    decorators: [BackupStoryUtilities.provideBackend({ loading: true })]
};

export const LoadingFailed: Story = {
    args: { canManage: true },
    decorators: [BackupStoryUtilities.provideBackend({ unavailable: true })]
};

// the storage refuses every secret but `storage-secret`, so adding a bucket or an SFTP server, or setting a new secret,
// shows the message of the api in the error dialog.
export const AddRefused: Story = {
    args: { canManage: true },
    decorators: [BackupStoryUtilities.provideBackend({ secret: BACKUP_TRANSPORT_SECRET })]
};

// removing the bucket, or changing its settings, shows the backups the api names in the error dialog; the others are
// removed.
export const DeleteRefused: Story = {
    args: { canManage: true },
    decorators: [BackupStoryUtilities.provideBackend({ backups: { [BACKUP_TRANSPORT_IDS.bucket]: BUCKET_BACKUPS } })]
};

// a tape library of a kind of the app the view doesn't know, whose settings show as they are, and only its name changes
// in its dialog.
export const OtherKind: Story = {
    args: { canManage: true },
    decorators: [BackupStoryUtilities.provideBackend({ transports: [...BACKUP_TRANSPORTS, TAPE_TRANSPORT] })]
};