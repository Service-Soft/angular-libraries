# Changelog

## 22.5.1

### Features
- The labels `discardTitle` and `discardMessage` of the sync dialog.

### Fixes
- The sync dialog asks before it discards a single change, which can't be synced afterwards, like it does before it
  discards every change.
- The offline status bar takes up no space while it says nothing: its empty live region kept its padding.

## 22.4.0

### Breaking changes
- `OfflineService.cacheRequest` is async and resolves with the kept request, as it keeps the files of a multipart body
  first.

### Features
- Requests with a multipart body are kept offline: their texts with the request, their files in IndexedDB through the
  new `OfflineFilesService`, until they are synced or discarded. The `body` of `OfflineRequestMetadata` gives their
  values as json, which the offline answer and `applyOfflineData` use. `CachedRequest` has the new `formData`.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
- Icons are imported from one file each, so a page only loads the icons it shows.
