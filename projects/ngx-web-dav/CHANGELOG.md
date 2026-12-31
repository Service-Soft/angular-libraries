# Changelog

## 22.5.1

### Breaking changes
- `provideWebDavConfig` provides the `WebDavConnectionsService` and the `FileMirrorService` as well, so the views use the
  config of the injector it is in, like a route, where they used the one of the application before. An app that
  extends one of them provides its own after the config, in the same providers, with `useClass`.
- `WebDavConnectionService` isn't provided in the root anymore: `ngx-web-dav-connections` provides its own, and a
  component that injects it adds it to its `providers`.
- The buttons of a share link that copy and revoke it are icons, named like before.
- `@fortawesome/free-solid-svg-icons` is a peer dependency, for the icons of buttons, which `@service-soft/ui` has as
  well.
- Requires `@service-soft/ngx-entity` 22.5.1, a new peer dependency: install it and add `@import "@service-soft/ngx-entity";`
  to your global stylesheet.
- `ngx-web-dav-connections` is a table of ngx-entity: a dialog adds a connection, a row opens the dialog that changes
  it and its password, which keeps the stored one while it is left empty, and a question asks before deleting it. What
  the api refuses about a value shows at its field, and a connection that is still used goes to the `ErrorHandler`.
  With `canManage`, the rows are selectable, and the menu "With selected" above the table deletes the selected ones
  after one question.
  The texts the table and its dialogs take from ngx-entity are gone from `WebDavConnectionsLabels`: `loading`,
  `loadingFailed`, `requestFailed`, `chooseKind`, `newPassword`, `edit`, `changePassword`, `delete`, `save`, `cancel`,
  `added`, `saved`, `passwordChanged` and `deleted`. Translate them with the config of ngx-entity.
- What the api refuses in the conflicts and the share link goes to the `ErrorHandler` of the app, like the dialog of
  `@service-soft/ngx-error-handling`, instead of a message in the view. Resolving a conflict and revoking a link are
  sent from their question, which stays open while the api refuses. `requestFailed` of the conflicts and share link
  labels is removed. A browser that doesn't copy the link still says so in the view.
- The conflicts are a `ui-list` of `@service-soft/ui` 22.5.1, which says that no file is in conflict inside its frame.

### Features
- `WebDavConnection`, the class of the connections for ngx-entity, and `WebDavConnectionService`, its `EntityService`,
  of `@service-soft/ngx-web-dav/connections`.
- `resolveConnectionsUrl` of the `WebDavConnectionsService` resolves the url of the connection routes.
- `ngx-web-dav-calendar-connection` of the new entry point `@service-soft/ngx-web-dav/calendar-connection`: the
  connection of the logged in user to a calendar of their own, which the api writes into for them, like the due dates
  of the tasks they are assigned to. It connects one in a dialog, tests, changes and removes it, and says since when and
  why the api paused it. It reads the `UserCalendarConnectionController` routes of zibri 3.5 at the new
  `calendarConnectionUrl` of the config, through the new `CalendarConnectionService`, and its texts are the new
  `calendarConnection` labels.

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
