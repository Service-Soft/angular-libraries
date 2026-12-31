# Changelog

## 22.5.1

### Features
- `color` of `ngx-footer`: its background, `'surface-container'` by default, `'surface'`, a theme color, or
  `'inverse'`, a dark footer in both modes, whose rows take the colors of dark mode. `provideFooterConfig` sets it.
- `hideText` of a `NavLink` shows only its icon in a row, up to a width or `'always'`, like the call of a navbar on a
  phone or the links to social media in a footer. The name stays its name for screen readers and shows in the drawer.
  `hideText` of a `NavTitle` takes `'always'` as well.
- `linkAppearance` of `provideNavigationConfig`: `'nav-pill'` marks the current page of the links of the navbar, its
  drawer and the footer as a bold pill in the tint of their color, instead of underlining it. It needs
  `@service-soft/ui` 22.5.1.
- `appearance="folder"` of `ngx-secondary-nav`: the tabs of a folder on the bottom edge of a section, inside its
  `ui-section-end`, the current page in the color of the section below it, which shows that page. It needs
  `@service-soft/ui` 22.5.1.
- `hide` of a navbar element leaves it out of the navbar up to a width, `'sm'`, `'md'` or `'lg'`, without moving it into
  the drawer, like a tagline a phone has no room for.
- `subtitle` of a `NavTitle` shows a smaller second line below the title, `logo` a logo in front of it in the same
  link, and `hideText` leaves only the logo up to a width, with the text still the name of the link for screen
  readers, like the name of a business next to its logo, which a phone has no room for. The subtitle is like the name
  of the owner below the name of a business.
- `priority` of a `NavLogo` loads it right away and before other images, like the logo of the navbar, which is at the
  top of every page. Without, it loads once it nears the screen.
- Content inside `ngx-navbar` shows below its rows, in the header but outside of the navigation, like a bar of opening
  hours that stays with a sticky navbar.
- A sticky or fixed `ngx-navbar` gives the `ViewportScroller` its height as the offset, so a link to a part of a page
  scrolls that part below the navbar rather than behind it.
- `layout` of a `FooterRow`: `'columns'` shows the elements of the row as columns of the same width, each starting at
  15rem, lined up at their top and below each other where they don't fit, like the business, its opening hours and its
  contact of a website. `'groups'`, by their position, stays the default. `ngx-nav-row` takes it as its input `layout`.
- `divider` of a `FooterRow` draws a line above the row, which separates it from the rows above, like the copyright
  from the columns. `ngx-nav-row` takes it as its input `divider`.
- `siteName` of `provideSeoConfig` is the `og:site_name` of every page, which a shared link shows next to its title.
  Every page also has `og:type` `website`, and a `twitter:card`, which shows its image large on X.

### Fixes
- A link of `ngx-secondary-nav` keeps the scroll position of the page, where the router scrolled to the top, out of
  the row that was just clicked. `ngx-nav-anchor` takes the input `scroll` of `RouterLink` for it. The peer dependency
  `@angular/router` is `^22.3.0`, the first with it.
- `og:locale` of a language whose code has no territory, like `de`, is the territory it is most likely spoken in,
  `de_DE`: Open Graph takes nothing else, and a shared link read `de` as no language.
- The page of unknown urls (`path: '**'`) and a page with `noindex` in its `robots` have no canonical url. A canonical
  url says which url to index, which a page that answers 404 or says noindex isn't.
- The button that opens the navigation on small screens is an icon button, so it shows its name as a tooltip.
- A link to a route with pages below it, its `children` or `loadChildren`, is the current page on each of them as well,
  like a section on the pages of its `ngx-secondary-nav`, where it was the current page on its own path alone.
- `ngx-language-switcher` inside of a `ui-menu`, like a menu of the navbar, is an item that names the current language
  and opens the languages as a submenu, instead of putting them between the other items of the menu.
- A row of the navbar without elements in its center gives its end all the space its start doesn't need, instead of half
  the row, so the links at the end of a navbar with the width of the content no longer wrap long before the row is full.
- The same for a row of the footer, or another `stacked` row, from sm on: its links at the end wrapped once they
  filled half of the row, like the legal links of a footer next to the copyright.
- `ngx-footer` has space around and between its rows, which ran into each other, most of all where the columns or the
  groups of a row go below each other on a phone, and a line above it, which sets it apart from a section of its color
  above it, like in dark mode.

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
