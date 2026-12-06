# Changelog

## 22.5.0

### Features
- `appearance="tabs"` of `ngx-secondary-nav` shows the pages of a section as tabs on a line, like the underlined tabs of
  ui, instead of pills. `SecondaryNavAppearance` of `/secondary-nav` names both.
- `languageInterceptor` of `/language-switcher` sends the `LOCALE_ID` of the app as the `Accept-Language` of every
  request that names none, so an api answers in the language the switcher marks rather than in those of the browser.
- `appearance: 'icon'` of a `menu` shows only its icon in a row, like a menu of the account, with its name as the
  accessible name of the button. The drawer shows its name and icon as before.
- `activeRoutes` of a link to a route names further routes on which it is the current page as well, with the pages
  below them, like the tasks a board opens below its route, while the link stays exact for the pages beside it.
  `NavActiveDirective` of `/navigation` marks the links, in place of `routerLinkActive`. A route with a parameter, like
  `boards/:id`, never matches, and development builds throw for one.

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
