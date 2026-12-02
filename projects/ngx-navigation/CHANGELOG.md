# Changelog

## 22.4.0

### Breaking changes
- The navbar starts with a "Skip to content" button, shown on focus, which moves the focus to `NavbarConfig.content`
  (`'main'` by default). Give the main content of your app that selector, or configure another one.
- `NavbarConfig.content`, `NavbarLabels.skipToContent` and `NavigationConfig.rowWidth` are new keys. Code that builds
  one of these configs completely by hand has to add them; the providers take partial configs as before.

### Features
- `NavigationConfig.rowWidth` (`'full'` or `'content'`, type `NavRowWidth`), and the inputs `width` and `stacked` of
  `ngx-nav-row`.
- The footer stacks its groups, centered, on phones.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
- Icons are imported from one file each, so a page only loads the icons it shows.

### Fixes
- The language switcher replaces a language prefix that is already in the url, instead of adding a second one, like
  `/de/de/…`.
