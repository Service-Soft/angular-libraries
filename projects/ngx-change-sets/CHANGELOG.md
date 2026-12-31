# Changelog

## 22.5.1

### Fixes
- Resetting and rolling back are sent from the question that confirms them, which shows that it works and stays open
  while the api refuses, whose error goes to the `ErrorHandler` of the app, instead of closing first. Needs
  `@service-soft/ui` 22.5.1.
- The Reset button of a change set shows a chevron after its text, from `ui-button`, and its icon before it, so it is
  clear that it opens the menu of resetting the change and rolling back to it rather than resetting right away.

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.

## 22.4.0

### Breaking changes
- The peer `zibri-contract` is `^3.3.0`, was `^3.1.0`, like in every library of `@service-soft`.
- The dates of change sets and of changed values follow the `LOCALE_ID` of the app by default, instead of
  `dd.MM.yyyy HH:mm`. Set `dateFormat` and `valueDateFormat` of the config to `'dd.MM.yyyy HH:mm'` to keep the old
  format. Both are `string | undefined` now.

### Features
- `@service-soft/ngx-change-sets/changes`: `<ngx-changes>`, the table of the changed values, on its own, with
  `provideChangesConfig`, `ChangeValueUtilities` and `ValueChange`.
- `@service-soft/ngx-change-sets/entity-field`: the change sets of an entity as a field of an ngx-entity form, which
  replaces the entity of the form when a change set is undone. Needs the optional peer `@service-soft/ngx-entity`.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
- Icons are imported from one file each, so a page only loads the icons it shows.
