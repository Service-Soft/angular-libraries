import { inject, InjectionToken, Provider } from '@angular/core';
import { ZIBRI_BACKUP_TRANSPORT_KINDS } from 'zibri-contract';

import { BackupConfigChanges } from './backup-config-changes.model';
import { BackupConfig } from './backup-config.model';
import { BackupLabelsChanges } from './backup-labels-changes.model';
import { BackupLabels } from './backup-labels.model';

/**
 * The texts of the views when nothing changes them, as $localize, which an app translates like its own.
 * @returns The default labels.
 */
function getDefaultBackupLabels(): BackupLabels {
    return {
        tenantTransports: {
            transports: $localize`:@@ngx-backup.api.tenantTransports.transports:Storage of the backups`,
            loading: $localize`:@@ngx-backup.api.tenantTransports.loading:Loading`,
            loadingFailed: $localize`:@@ngx-backup.api.tenantTransports.loadingFailed:The storage of the backups couldn't be loaded.`,
            requestFailed: $localize`:@@ngx-backup.api.tenantTransports.requestFailed:The request couldn't be sent. Please try again.`,
            noTransports: $localize`:@@ngx-backup.api.tenantTransports.noTransports:There is no storage for the backups yet.`,
            name: $localize`:@@ngx-backup.api.tenantTransports.name:Name`,
            nameHint: $localize`:@@ngx-backup.api.tenantTransports.nameHint:What the storage is called, like Office bucket`,
            kind: $localize`:@@ngx-backup.api.tenantTransports.kind:Kind`,
            chooseKind: $localize`:@@ngx-backup.api.tenantTransports.chooseKind:Choose the kind of storage`,
            kinds: {
                [ZIBRI_BACKUP_TRANSPORT_KINDS.S3]: $localize`:@@ngx-backup.api.tenantTransports.kinds.s3:S3 bucket`,
                [ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP]: $localize`:@@ngx-backup.api.tenantTransports.kinds.sftp:SFTP server`,
                [ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV]: $localize`:@@ngx-backup.api.tenantTransports.kinds.web-dav:Folder of a WebDAV server`,
                [ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD]: $localize`:@@ngx-backup.api.tenantTransports.kinds.nextcloud:Folder of a Nextcloud`
            },
            endpoint: $localize`:@@ngx-backup.api.tenantTransports.endpoint:Endpoint`,
            endpointHint: $localize`:@@ngx-backup.api.tenantTransports.endpointHint:The address of the storage, like https://s3.eu-central-1.amazonaws.com`,
            bucket: $localize`:@@ngx-backup.api.tenantTransports.bucket:Bucket`,
            region: $localize`:@@ngx-backup.api.tenantTransports.region:Region`,
            regionHint: $localize`:@@ngx-backup.api.tenantTransports.regionHint:Like eu-central-1`,
            accessKeyId: $localize`:@@ngx-backup.api.tenantTransports.accessKeyId:Access key ID`,
            secretAccessKey: $localize`:@@ngx-backup.api.tenantTransports.secretAccessKey:Secret access key`,
            newSecretAccessKey: $localize`:@@ngx-backup.api.tenantTransports.newSecretAccessKey:New secret access key`,
            prefix: $localize`:@@ngx-backup.api.tenantTransports.prefix:Folder in the bucket`,
            prefixHint: $localize`:@@ngx-backup.api.tenantTransports.prefixHint:The backups go below it. Leave it empty for the top of the bucket`,
            topOfBucket: $localize`:@@ngx-backup.api.tenantTransports.topOfBucket:The top of the bucket`,
            addressingStyle: $localize`:@@ngx-backup.api.tenantTransports.addressingStyle:Bucket named in`,
            addressingStyles: {
                'virtual-hosted': $localize`:@@ngx-backup.api.tenantTransports.addressingStyles.virtual-hosted:The host, like agency-backups.s3.example.com`,
                'path': $localize`:@@ngx-backup.api.tenantTransports.addressingStyles.path:The path, like s3.example.com/agency-backups`
            },
            host: $localize`:@@ngx-backup.api.tenantTransports.host:Host`,
            port: $localize`:@@ngx-backup.api.tenantTransports.port:Port`,
            portHint: $localize`:@@ngx-backup.api.tenantTransports.portHint:Leave it empty for 22`,
            defaultPort: $localize`:@@ngx-backup.api.tenantTransports.defaultPort:22`,
            username: $localize`:@@ngx-backup.api.tenantTransports.username:Username`,
            hostKeyFingerprint: $localize`:@@ngx-backup.api.tenantTransports.hostKeyFingerprint:Fingerprint of the host key`,
            hostKeyFingerprintHint: $localize`:@@ngx-backup.api.tenantTransports.hostKeyFingerprintHint:Its SHA256 fingerprint as ssh-keygen -lf prints it, like SHA256:…`,
            path: $localize`:@@ngx-backup.api.tenantTransports.path:Folder on the server`,
            login: $localize`:@@ngx-backup.api.tenantTransports.login:Log in with`,
            logins: {
                password: $localize`:@@ngx-backup.api.tenantTransports.logins.password:A password`,
                privateKey: $localize`:@@ngx-backup.api.tenantTransports.logins.privateKey:A private key`
            },
            keepLogin: $localize`:@@ngx-backup.api.tenantTransports.keepLogin:The login it has`,
            password: $localize`:@@ngx-backup.api.tenantTransports.password:Password`,
            privateKey: $localize`:@@ngx-backup.api.tenantTransports.privateKey:Private key`,
            privateKeyHint: $localize`:@@ngx-backup.api.tenantTransports.privateKeyHint:In OpenSSH format, as it is written in its file`,
            passphrase: $localize`:@@ngx-backup.api.tenantTransports.passphrase:Passphrase`,
            passphraseHint: $localize`:@@ngx-backup.api.tenantTransports.passphraseHint:Only for a private key that is encrypted with one`,
            connection: $localize`:@@ngx-backup.api.tenantTransports.connection:Connection`,
            chooseConnection: $localize`:@@ngx-backup.api.tenantTransports.chooseConnection:Choose the connection`,
            connectionHint: $localize`:@@ngx-backup.api.tenantTransports.connectionHint:One of the WebDAV connections, whose password it logs in with`,
            nextcloudConnectionHint: $localize`:@@ngx-backup.api.tenantTransports.nextcloudConnectionHint:One of the Nextcloud connections, logged in as the user who owns the folder`,
            noConnections: $localize`:@@ngx-backup.api.tenantTransports.noConnections:There is no connection to a server of this kind yet. Add one to the WebDAV connections first.`,
            folder: $localize`:@@ngx-backup.api.tenantTransports.folder:Folder`,
            folderHint: $localize`:@@ngx-backup.api.tenantTransports.folderHint:Relative to the URL of the connection, like Backups. Leave it empty for the folder of the connection`,
            nextcloudFolderHint: $localize`:@@ngx-backup.api.tenantTransports.nextcloudFolderHint:Relative to the URL of the connection, like Backups. Only the app writes into it`,
            folderOfConnection: $localize`:@@ngx-backup.api.tenantTransports.folderOfConnection:The folder of the connection`,
            sharedWithUsers: $localize`:@@ngx-backup.api.tenantTransports.sharedWithUsers:Shared with the users`,
            sharedWithGroups: $localize`:@@ngx-backup.api.tenantTransports.sharedWithGroups:Shared with the groups`,
            sharedWithHint: $localize`:@@ngx-backup.api.tenantTransports.sharedWithHint:Their IDs in the Nextcloud, each followed by Enter. They read the backups and sync them to their devices`,
            nobody: $localize`:@@ngx-backup.api.tenantTransports.nobody:Nobody`,
            secretHint: $localize`:@@ngx-backup.api.tenantTransports.secretHint:It is stored and never shown again.`,
            keepSecretHint: $localize`:@@ngx-backup.api.tenantTransports.keepSecretHint:Leave it empty to keep the one it has.`,
            editHint: $localize`:@@ngx-backup.api.tenantTransports.editHint:While backups are stored on it, only its name and its secret can change.`,
            add: $localize`:@@ngx-backup.api.tenantTransports.add:Add storage`,
            edit: $localize`:@@ngx-backup.api.tenantTransports.edit:Edit`,
            delete: $localize`:@@ngx-backup.api.tenantTransports.delete:Remove`,
            save: $localize`:@@ngx-backup.api.tenantTransports.save:Save`,
            cancel: $localize`:@@ngx-backup.api.tenantTransports.cancel:Cancel`,
            testing: $localize`:@@ngx-backup.api.tenantTransports.testing:Testing the storage…`,
            added: name => $localize`:@@ngx-backup.api.tenantTransports.added:The storage ${name}:name: was added.`,
            saved: name => $localize`:@@ngx-backup.api.tenantTransports.saved:The storage ${name}:name: was saved.`,
            deleted: name => $localize`:@@ngx-backup.api.tenantTransports.deleted:The storage ${name}:name: was removed.`,
            deleteQuestion: name => $localize`:@@ngx-backup.api.tenantTransports.deleteQuestion:Remove the storage ${name}:name:?`,
            deleteWarning: $localize`:@@ngx-backup.api.tenantTransports.deleteWarning:The app forgets the storage and its secret, and backs up nothing to it anymore. What is stored on it stays there. While backups are stored on it, it can't be removed: delete those backups first.`
        }
    };
}

/**
 * The values of the backups when nothing changes them. Their texts are $localize, which an app translates like its
 * own, and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultBackupConfig(): BackupConfig {
    return {
        baseUrl: undefined,
        canManage: false,
        headingLevel: 2,
        labels: getDefaultBackupLabels()
    };
}

/**
 * Merges the labels to change into the ones of the parent, view by view.
 * @param parent - The labels of the parent injector.
 * @param changes - The labels to change.
 * @returns The merged labels.
 */
function mergeLabels(parent: BackupLabels, changes: BackupLabelsChanges | undefined): BackupLabels {
    return {
        tenantTransports: { ...parent.tenantTransports, ...changes?.tenantTransports }
    };
}

/**
 * Where the backup transports are, and the values their views use, below this injector. Change them with
 * provideBackupConfig.
 */
export const BACKUP_CONFIG: InjectionToken<BackupConfig> = new InjectionToken<BackupConfig>(
    'BACKUP_CONFIG',
    { providedIn: 'root', factory: () => getDefaultBackupConfig() }
);

/**
 * Sets where the backup transports are, `{ baseUrl }`, and changes the values their views use, like whether the user
 * may manage them or the labels to translate them. Provide it in the application config for the whole app, or in a
 * component or route for only that part of it. Values you leave out are taken from the parent injector, including
 * single labels.
 * @param config - The values to change.
 * @returns The provider for BACKUP_CONFIG.
 */
export function provideBackupConfig(config: BackupConfigChanges): Provider {
    return {
        provide: BACKUP_CONFIG,
        useFactory: (): BackupConfig => {
            const parent: BackupConfig = inject(BACKUP_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultBackupConfig();
            return {
                ...parent,
                ...config,
                baseUrl: config.baseUrl ?? parent.baseUrl,
                labels: mergeLabels(parent.labels, config.labels)
            };
        }
    };
}
