# Changelog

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
