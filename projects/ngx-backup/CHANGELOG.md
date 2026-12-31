# Changelog

## 22.5.1

### Breaking changes
- `provideBackupConfig` provides the `BackupTransportsService` as well, so the views use the config of the injector it
  is in, like a route, where they used the one of the application before. An app that extends the service provides its
  own after the config, in the same providers, with `useClass`.
- `BackupTransportEntityService` isn't provided in the root anymore: `ngx-backup-tenant-transports` provides its own,
  and a component that injects it adds it to its `providers`.
- The storage of the tenant is a table of `@service-soft/ngx-entity`, which is a peer dependency now: each row shows its
  name, its kind and where it keeps the backups, and opens a dialog with its settings, read-only without `canManage`.
  Storage is added, changed and removed in dialogs. The heading of the view, of `headingLevel`, is the label of the
  table.
- What the api refuses goes to the `ErrorHandler` of the app, like the dialog of `@service-soft/ngx-error-handling`,
  which is no peer dependency anymore. Its announcements of an added, saved and removed storage are the snackbar of
  `notifyChanges` of ngx-entity, off by default.
- Removed labels of `tenantTransports`: `loading`, `loadingFailed`, `requestFailed`, `newSecretAccessKey`,
  `topOfBucket`, `defaultPort`, `folderOfConnection`, `nobody`, `edit`, `delete`, `save`, `cancel`, `testing`,
  `added`, `saved` and `deleted`. New are `settings`, `secret` and `location`.
- `headingLevel` heads only the view, the label of its table: it has no sections anymore.
- `deleteQuestion` and `deleteWarning` of `tenantTransports` say delete instead of remove, like the button of the
  question: "Delete the storage …?".

### Features
- `BackupTransport` and `BackupTransportEntityService` of `@service-soft/ngx-backup/tenant-transports`, for a table of
  your own.

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.

## 22.4.0

First release.

### Features
- `@service-soft/ngx-backup/api`: `BackupTransportsService` and its config.
- `@service-soft/ngx-backup/tenant-transports`: where the backups of a tenant are stored, on S3, SFTP, WebDAV or a
  Nextcloud, with a secret that is only written.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
