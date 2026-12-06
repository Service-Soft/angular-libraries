# Changelog

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.

### Features
- `sourceLabelLoaders` of the config name what a file in conflict is of, by its source type, like `Invoice 2026-041`
  for an invoice: a `FileMirrorSourceLabelLoader` loads it by the id of the source, in the injection context of the
  view, once per source while the view shows, also when the conflicts load again. A file of a type without one shows
  its type and id, as before.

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
