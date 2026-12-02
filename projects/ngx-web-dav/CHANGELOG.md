# Changelog

## 22.4.0

First release.

### Features
- `@service-soft/ngx-web-dav/api`: `WebDavConnectionsService`, `FileMirrorService` and their config.
- `@service-soft/ngx-web-dav/connections`: the WebDAV and Nextcloud connections of a tenant, with a password that is
  only written.
- `@service-soft/ngx-web-dav/conflicts`: the files the file mirror couldn't write, to overwrite them or stop mirroring
  them.
- `@service-soft/ngx-web-dav/share-link`: the Nextcloud share link of a file, to copy and revoke.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
