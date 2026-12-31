# Changelog

## 22.5.1

### Fixes
- The log history is a striped `ui-list`, which doesn't clip what an entry shows to its border. Requires
  `@service-soft/ui` 22.5.1.

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.

## 22.4.0

### Breaking changes
- The peer `zibri-contract` is `^3.3.0`, was `^3.1.0`, like in every library of `@service-soft`.

### Features
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
- Icons are imported from one file each, so a page only loads the icons it shows.
