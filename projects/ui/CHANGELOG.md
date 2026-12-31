# Changelog

## 22.5.1

### Breaking changes
- `ui-input-autocomplete` always takes a text of its own, which its options only suggest: `freeText` is gone, and so
  is `optionNotChosen` of the error messages of `provideInputConfig`. To choose only one of the options, use a
  `searchable` `ui-input-select`.
- `customValue` of `ui-input-chips` is required: chips are for values the user types, like new tags. To choose only
  some of the options, use a `searchable` `ui-input-multi-select`.
- `ui-stepper` isn't `linear` by default anymore: the user may click the name of a step they reached. Pass
  `[linear]="true"`, or `linear: true` to `provideStepperConfig`, to only move with the buttons.
- `ui-heading` brings its font and its size: `'headline'` for level 1, `'title'` for 2 and `'label-lg'` below, or the
  one of its new input `size` (`HeadingSize`). Replace classes like `font-heading text-title` with `size="title"`:
  a size class of your own competes with its own. A heading of a label size has the weight of a heading now,
  like the name of a contact `ui-person-card` and the title of a compact `ui-empty-state`.

### Features
- `description` of an `InputOption`: more about the option, below its label in the list of `ui-input-select`,
  `ui-input-autocomplete`, `ui-input-multi-select` and `ui-input-chips`. The field shows the label only.
- `variant="cards"` of `ui-steps`: an outlined card for each step, its number tinted at the top, like the steps of a
  first visit. `provideStepsConfig` sets it.
- `intro` of a group of `ui-category-overview`: a sentence below its name that says what the category is about.
- `@service-soft/ui/breakpoint`: inputs by the width of the screen. A `ResponsiveValue` is one value or one from each
  breakpoint of Tailwind on, like `{ default: true, md: false }`, and works with media queries only, so a page rendered
  on the server already shows the one of its width. `compact` and `dayFormat` of `ui-opening-hours` and `compact` of
  `ui-rating-badge` take one, like compact hours or badges on a phone only, rather than the component twice, each
  hidden at the other width. `BreakpointUtilities` does the same for a component of your own.
- `color="inverse"` of `ui-button`, for a button on `surface-inverse`: light with dark text filled, light text
  outlined and as text, in both modes, with a light focus ring. Its states are the new tokens
  `--color-on-inverse-hover`, `-pressed`, `-tint` and `-tint-pressed`, whose contrast the tests check. Replaces a
  `.light` outlined button, whose focus ring was the color of the light mode on the dark area.
- `ui-opening-hours-today`, today's opening hours in one line with whether the business is open now, like in a bar
  below the navbar: 'Open now · Today 8:00 AM – 12:00 PM, 2:00 PM – 6:00 PM'. Worked out in the browser only, like the
  status of `ui-opening-hours`, whose week and texts it takes.
- `appearance="nav-pill"` of `ui-link`: an item of a navigation, like `nav`, whose current page is a bold pill in the
  tint of its color instead of underlined.
- `variant="outlined"` of `ui-badge`: its color as text and border on the surface, like the place of a business on
  its hero.
- `ui-section-actions`, what stands at the end of the header of a `ui-section`, like a link to all of its items or a
  button, beside the heading and its lead, which leave it room, or below them where both don't fit.
- `semanticHeading` of `ui-section`: the eyebrow is the heading of the section instead of the large text, like
  'Treatments' above a question on a page, or neither is, like an intro above tabs whose pages have their own heading.
  The large text looks the same. `provideSectionConfig` sets it.
- `overlay` of `ui-details`: the part that opens is a native popover over the page below it, which moves nothing,
  like the opening hours in a sticky navbar. The browser closes it on escape and on a click outside of it.
- `bordered` of `ui-card`: a filled card with the border of an outlined one, like the placeholder of a
  `ui-consent-gate`. `provideCardConfig({ bordered })` sets it for every card.
- `ui-map-route`, the link that plans the route below a `ui-map`, for a place of its own, like below the directions.
  `routeLink` of `ui-map` leaves the one below the map out.
- `routerLink` of an item of `ui-category-overview` makes its title a link to that route of the app, drawn as one, and
  its whole card the target. `@angular/router` is an optional peer dependency, which only the category overview loads.
- `textLines` of `ui-category-overview`: long texts of its items show their first lines, as an expandable text with a
  button that shows all of it in place, like whole descriptions of treatments. All of it stays in the page.
- `toggle="chevron"` of `ui-expandable-text`: the button is a chevron beside its last line instead of a text below it,
  which turns while it is open, like the one of `ui-details`. `toggle` of `provideExpandableTextConfig` sets it for
  every expandable text.
- `layout="grid"` of `ui-filter-tiles`: tiles of one width in as many columns as fit, and `size="lg"`, a larger,
  bolder label and count, like the categories above a list of cards. `provideFilterTilesConfig` sets both.
- `showLabel` of `ui-filter-tiles`: its label shows above the tiles, as the name of their group, like 'Choose a
  category', and `countDisplay="label"` shows the count of a tile in the words of `countLabel`, like '3 treatments'.
  `provideFilterTilesConfig` sets both.
- The utility `grid-cols-fill-*` of the theme: as many columns of one width as fit, each at least that many steps of
  the spacing wide, like `grid-cols-fill-36`.
- `surface-inverse` and the tokens `--color-inverse` and `--color-on-inverse`: a dark area in both modes, like a call
  to action or a banner, whose content is dark mode whichever mode the page is in. Its background is the dark surface on
  a light page and a step lighter than the page on a dark one, so it is set apart in both, where `.dark` on an element
  was the color of the page in dark mode. `background="inverse"` of `ui-section` makes a section of it. The contrast
  tests check the content of dark mode on it in both modes.
- `compact` of `ui-opening-hours`, for a footer: closed days without a note are left out, the ranges of a day share a
  line, separated by a dot, and the days are closer together, without lines between them. Today is bold, its label
  only for screen readers.
- `size` of `ui-callout`: `sm` is closer to its content and in smaller text, like next to the opening hours of a footer.
- `ui-link` keeps a phone number, a link whose `href` starts with `tel:`, on one line.
- `textFirst` of `ui-media-split` puts the text before the media while they are below each other, and for screen
  readers, like the name of a business above its photo in a hero on a phone.
- `compact` of `ui-section` gives it the space of the new token `--spacing-section-padding-compact` above and below it,
  about half of the usual, like a hero right below the navbar.
- `ui-section-end` inside a `ui-section` sits on its bottom edge, below its content, and the section has no space below
  it then, like tabs at the bottom of a hero that lead into the section below it. The end has the
  new token `--spacing-section-end` above it, on top of the gap to the content, and the next section only that much
  above its content, so the tabs belong to the section they lead into. `border` and `shadow` of `ui-section-end`, or
  `endBorder` and `endShadow` of `provideSectionConfig`, separate the sections by a line, or by a shadow the next
  section casts, the new token `--shadow-section-end`. The current folder tab takes them as well, the shadow being the
  new token `--shadow-link-folder`, and opens into the next section.
- The appearance `folder` of `ui-link`: an item of a row of tabs on the bottom edge of a section in surface-container,
  the current page a tab in surface with rounded top corners, the color of the section below it. The new token
  `--radius-link-folder` rounds them.
- `photoSizes` of `ui-person-card`: how wide the photo of a portrait shows at which width of the screen, like
  `'(min-width: 64rem) 15rem, 100vw'`, so with an `IMAGE_LOADER` the browser loads the size of the photo that fits. The
  photo of a contact card is 5rem wide by itself.
- The portrait of a `ui-testimonial` of the variant `quote` is round, 16rem, and comes before the quote: beside it
  once the testimonial is 48rem wide, centred above it where it is narrower.
- `cite` of `ui-testimonial`: the url of where the quote comes from, like a review on Google. The subtitle links to it
  in a new tab, or the name without a subtitle, and the `<blockquote>` cites it.
- `externalIcon` of `ui-link` leaves out the small icon of a link to another site or a new tab, like for a link that
  already ends with an arrow; `provideLinkConfig({ externalIcon: false })` for every link. Screen readers still hear
  that it opens a new tab.
- `variant` of `ui-rating-badge`: `card` shows the rating more prominently, outlined, with the value large next to the
  stars, for a rating worth showing off like at the top of a page. `pill` stays the default, which
  `provideRatingBadgeConfig({ variant })` changes. `count` shows the number of reviews: on a pill in brackets behind
  the stars, like "(40)", on a card below the stars with the `countLabel` of the config, like "40 reviews", both in
  the color and the underline of a link. Screen readers read the `countLabel` for both. The pill shows the value before
  the stars, like on Google. `compact` puts the pill or the card in two lines, without the value, with the `countLabel`
  below the stars, in the style of a link, and the logo as high as both lines, which is narrow enough for two next to
  each other on a phone.
- `injector` of the options of `DialogService.open` and `confirm`: the content of the dialog injects from it, like the
  injector of the component that opens it, so it gets what that component and its route provide.
- The utilities `dialog-padding-*` and `sticky-bottom` of the theme: `ui-dialog` keeps its padding in
  `--dialog-padding`, which what sticks to its bottom while it scrolls reaches into, like the buttons of an editor of
  ngx-entity, so nothing scrolls by below them.
- `MarkdownUtilities.resolvePlainText` of `@service-soft/ui/markdown` gives the text of markdown without it, like for a
  glimpse of a description cut off after two lines.
- `labelLevel` of `ui-table` makes its label a heading of that level, like the heading of a view the table is all
  of, which looks like a heading of that level.
- The spacing tokens of forms: `--spacing-form-field`, 1rem between the fields of a form, and
  `--spacing-form-actions`, 1.5rem above its buttons and the buttons of a dialog. The stepper and the confirm dialog
  use them, so a theme changes them for every form at once. `ui-stepper` puts its buttons 1.5rem below the content of
  a step, like before.
- `@service-soft/ui/list`: `ui-list` with `ui-list-item`s, items with lines between them, each with a title, a
  supporting text and buttons at its end, marked with `uiListItemTitle`, `uiListItemSupporting` and
  `uiListItemTrailing`, or content of its own. `emptyText` says that it has no items, `bordered` draws a border
  around them, `true` by default, changed with `provideListConfig`, and `striped` gives every second item a faint
  background.
- `heading` and `closeButton` of `ui-dialog` and of the options of `DialogService.open`: the dialog shows a heading,
  which names it, and a button that closes it, above its content. `closeButton` and its name `closeLabel` are
  defaults of `provideDialogConfig`. Without them, a dialog is unchanged.
- `DialogService.confirm(component, data)`: opens a dialog that asks, like the `ConfirmDialogComponent`, and resolves
  with whether the user confirmed.
- `@service-soft/ui/tooltip`: `uiTooltip` shows the name of an element without text of its own, like an icon-only
  button, as a tooltip, on hover and on keyboard focus. Every `ui-button` has it, so an `iconOnly` button shows its
  `aria-label`.
- A `ui-button` with text that opens a menu, with `uiMenuTrigger`, shows a chevron after its text, and the trigger sets
  `aria-haspopup="menu"`. `BUTTON_OPENS_MENU` of `@service-soft/ui/button` lets a directive of your own do the same.
- `color` of `ui-menu-item`: `'error'` for an item that takes something away, like deleting. `'neutral'` by default.
- The user may click the name of a step of a `ui-stepper` that isn't `linear` once they reached it, also one after
  the current step: the stepper goes on through each step in between, checked like Next with its controls and
  `beforeNext`, and stops at the first that isn't valid, which shows why. Such a step has its border and number in the
  color, so it stands apart from the steps the user didn't reach.
- `loadingFailed` of `ui-table`: while it has no rows, it says that they couldn't be loaded, `loadingFailedLabel` of
  `provideTableConfig`, in place of its empty states.
- `loading` of `ui-button`: while what it started still runs, like saving its form, it shows a spinner before its
  label, or in place of the icon of an icon-only button, ignores clicks, keeps the focus and isn't dimmed, and
  `aria-busy` tells assistive technology.
- `run` of the data of `ConfirmDialogComponent`: the dialog does what was confirmed itself, with a spinner in its
  confirm button, and closes with true once it is done. Escape doesn't close it meanwhile. When it fails, the error goes
  to the `ErrorHandler` and the dialog stays open.
- `keepOpenWhile` of `DialogRef` and `ui-dialog` keeps escape from closing a dialog until a work it started is done.
- `ui-tree-table` of the new entry `@service-soft/ui/tree-table`: a table whose rows are a tree, each row indented
  below the one its `parentKey` names and shown and hidden by the button of that row. `expanded` says which rows show
  the rows below them at first, `rowColor` and `rowId` color a row and give it an id to link to, and `reveal` shows a
  row below hidden ones.
- `submitLabel` of `ui-step`, the text of the button that goes on from the step in place of `nextLabel` or `finishLabel`
  of `ui-stepper`, like "Pay" on the step that pays.
- `beforeNext` of `ui-stepper` may return a text, like why the chosen car can't be booked: the stepper stays on the
  step and shows it below the button that goes on, as its error.
- `provideDialogConfig` of `@service-soft/ui/dialog` changes the defaults of `closeOnEscape`, `size` and `fullHeight`
  of every dialog, for the whole app or a part of it. It brings a `DialogService` of its own, so the dialogs opened from
  code there use them as well, and their content injects what that part of the app provides.
- `ui-input-multi-select` of the new entry `@service-soft/ui/input-multi-select`: a select to choose any number of
  several options, whose list stays open while the user chooses them one after the other.
- Filters of `ui-table` by several options (`multiSelect`), by a range of numbers (`numberRange`) and by a range of
  days (`dateRange`), whose value is a `TableFilterRange` `{ from, to }`. Their badges name the chosen options and the
  bounds, formatted for the locale. Their controls are only loaded with a table that has such a filter. `fromLabel`
  and `toLabel` of `provideTableConfig` name the fields of a number range.
- `searchable` of `ui-input-select` and `ui-input-multi-select`, and of `provideInputConfig` for all of them: the user
  types in it to search the options by their labels, for a long list, and `[(query)]` loads the options that fit the
  text from a backend. Leaving it shows the chosen options again. `BaseSelectDirective` of
  `@service-soft/ui/input-select` is what both share, and `InputUtilities.findOptionsByLabel` the search.
- `buttons` of `ui-stepper`: `[buttons]="false"` is for steps the app moves on itself through `step`, like once
  something was sent. Each step only shows its content, without buttons back and on and without a form, so the stepper
  fits inside a form of the app, and the name of a later step the user may go to shows it right away. `reached` says
  how far the user may go on by name, instead of as far as they went before. When the app moves on while the focus
  is in the stepper, like on a button of the step that hides, the heading of the step that shows takes it, as when
  the user goes to a step.
- `form` of `ui-step`: `[form]="false"` is for a step without fields of its own that holds a form of its own, like one
  that uploads a file right away. It keeps its buttons back and on, which go on without checking, without a form
  around the one it holds.
- `HeadingUtilities.resolveSubLevel` of `@service-soft/ui/heading`: the level of the headings of the sections below a
  heading, one deeper and at most 6.
- `badges` of `ui-input-string` and `ui-input-textarea`: parts of the text that show as badges, like a pseudonym or a
  `[redacted]` that stands for personal data the user may not read. An edit that cuts into one removes it as a whole,
  the cursor and the selection pass over it, and the badges move with their text as the user edits it and with the
  input as it scrolls. Screen readers read `textBadgesDescription` of `provideInputConfig` with the input meanwhile.
  `BaseTextInputDirective` is what both have, `InputTextBadgeUtilities` how the badges follow an edit.
- `placement` of `ui-card-media`: `'start'` puts the media next to the content of the card once its container is
  `@xl`, up to the start, top and bottom edges of the card. `ui-article-card` and `ui-showcase-card` draw their image
  with `ui-card-media` on a padded card now, instead of a flush card and corners of their own.
- `ui-bar-chart`, the bars of one or more series by category, like the revenue and the expenses of each month, with a
  legend, a tooltip for the pointer and the keyboard, negative values below the baseline and the values as a table in
  a `ui-details` below it. `provideBarChartConfig` sets its defaults.
- Chart palettes in `@service-soft/ui/chart`: the tokens `--color-chart-brand-1` and `-2` and `--color-chart-1` to `-8`,
  each with 3:1 on `surface` and `surface-container`, which the contrast tests check, the palettes `default`,
  `categorical` and `brand` of them, and gradients from one color to another.
  `provideChartConfig` adds palettes and picks the one charts use.
- `ui-metric`, a key figure of an overview, like the revenue of this month or a bank balance, with its label above it
  and an optional hint below it, like 'as of 31.03.'. Unlike `ui-stat`, it shows its value as it is, without counting.
  `provideMetricConfig` sets its default format.

### Fixes
- `uiScrollRegion` takes the focus where its content is taller than it as well, not only where it is wider, and
  `uiScrollRegionLabelledBy` names it by an element of the page. The panel of an `overlay` `ui-details` is such a region,
  named by its summary: on a screen lower than its content, like a phone held sideways, keyboard users scroll it to its
  end, also below its last link.
- An empty required input that is filled in at once, like a `ui-input-select` whose option is chosen, no longer leaves a
  gap below it, the space of an error that never showed.
- A `ui-button` with text starts no timers on hover for a tooltip, which only an icon-only button shows.
- The current `folder` link of a `ui-section-end` with a border no longer has a dark frame for a moment as it becomes
  the current one: its border fades in from transparent instead of from the color of its text.
- The text below the title of a `ui-article-card` shows the pointer, like the rest of the card, as a click on it follows
  the link as well.
- The portrait of a quote `ui-testimonial` is a `NgOptimizedImage`, which loads lazily and, with an image loader of the
  app, in the width of its circle, where it loaded the whole picture at once. An inline picture shows as before.
- The label of today of `ui-opening-hours` is centred in its pill and on the line of its day, where it was a pixel
  too high in Chromium.
- The box of a `ui-input-boolean`, the track of a switch and the info button of a hint are at the first line of a
  label of several lines, rather than centred on all of them, and the star of a required one follows the last word
  of the label, rather than standing at the end of the row.
- `--spacing-section-padding`, the space above and below a `ui-section`, is smaller on a phone, 3rem instead of 4rem,
  where it took a lot of the screen.
- `ui-callout` fills the height of its element, like when a grid stretches it next to a card. Its box was only as
  high as its text.
- `ui-table` with a hidden label and an empty `ui-table-actions`, like `ngx-entity-table` without a button above it,
  starts with its header row instead of an empty row above it, also when the actions hold a component that shows
  nothing, like the menu of the selected entities of a table without them.
- On a phone, the header of a `ui-table` whose columns can't be ordered or filtered and whose rows can't be selected is
  hidden, rather than an empty row that screen readers can't make sense of.
- The first value of a row of `ui-table` that opens looks like the other values, with an underline on hover, instead of
  a link: a pointer opens the whole row anyway. It is still the button keyboards reach.
- `ui-theme-switcher` inside of a `ui-menu`, like a menu of a navbar, is an item that names the current mode and opens
  the modes as a submenu, instead of putting them between the other items of the menu.
- The content of a tab of `ui-tabs` that isn't selected keeps its layout while hidden (`hidden="until-found"`), so what
  measures it gets its real size. A `fill` image of `NgOptimizedImage` in it, like a thumbnail of `ui-gallery`, warned
  in development that its height was zero when it loaded there, which a cached image does right away.
- `light` and `dark`, the classes that give an element and its content the colors of that mode, are utilities of the
  theme, which take variants, like `md:dark`, and which tailwind, and linters that ask it like
  `better-tailwindcss/no-unknown-classes`, know as classes. They were styles of their own before, which such a linter
  reported as unknown.

## 22.5.0

### Breaking changes
- `ui-input-date-range` is one box like one input, with a text for the start and one for the end and a line between
  them, and one button that opens its calendar, instead of two inputs with a label and a button each, so it lines up
  with the other inputs of a row. Where the box is too narrow for both texts, the end moves below the start. Focus moves on to
  the end once the start is typed in full, and back with Backspace or the left arrow at the beginning of the end. With
  `times`, each side is a day and a time in one text, and the calendar offers the times of a side next to the month
  after its day, instead of an input of the time of each side. `startLabel` and `endLabel` only name the sides for
  screen readers. Update tests that read the inputs of the times or the button of the end. `timeLabel` of
  `provideInputConfig` is removed: remove it from your config.
- The hint of an input shows in the tip of an info button beside its label instead of below the input, so inputs with
  and without a hint line up in a row. A click on the button, Enter or Space, or resting the mouse on it opens the tip;
  the hint still describes the input. Give a hint everyone needs, like a format, `hintDisplay="text"`, or set
  `hintDisplay: 'text'` in `provideInputConfig` to keep every hint below its input. `hintButtonLabel` of
  `provideInputConfig` names the button, `'More information'` by default. Update tests that read the hint below the
  input, or the first button or popover of a field. The name of the button contains the label, so a locator that
  matches part of a label, like `getByLabel('Email')` of Playwright, finds the button as well: find the input by its
  role and exact name, like `getByRole('textbox', { name: 'Email', exact: true })`. `getByLabel` with `exact` doesn't
  find a required one, as it reads the star of the label as well.

### Features
- The calendar of a date range connects its days by one band from the start to the end, behind their circles, rounded
  where a week ends, instead of a tinted circle for each day between them. `INPUT_DATE_CALENDAR_RANGE_BAND_CLASSES` and
  `INPUT_DATE_CALENDAR_BAND_CLASSES` of `@service-soft/ui/input-date` style it; the `inRange` state of
  `INPUT_DATE_CALENDAR_DAY_STATE_CLASSES` has no background of its own any more.
- `INPUT_BOX_CLASSES`, `INPUT_BOX_BACKGROUND_CLASSES` and `INPUT_BOX_SIZE_CLASSES` of `@service-soft/ui/input` style a
  box that looks like an input and holds inputs of its own, like the chips input and the date range input.
- `focus()` of `InputDateCalendarComponent` moves focus into the calendar again, for a control that moves it out while
  the calendar stays open.
- `appearance="tab"` of `ui-link` draws a link as a tab in a row of them on a line, like the underlined `ui-tabs`,
  the current page marked by a bar below it and in bold, for a navigation that looks like tabs. Its text in an element
  with `data-text` keeps the width of its bold text, so the tabs after it don't move on navigation.
- `fullHeight` of `ui-dialog` and of the options of `DialogService.open` makes a dialog as high as a modal dialog gets,
  whatever its content, so it keeps its size while the content loads or changes.

### Fixes
- The selected tab of `ui-tabs` keeps its width in bold, so the tabs after it no longer move when another one is
  selected.
- `ui-input-time-picker` emits a time chosen with a click once, the new one, instead of the time it had first: the list
  deselects that one in a change of its own.
- On a phone, the label of a column of `ui-table` no longer runs into the value beside it when it is longer than its
  width, like "Verwendungszweck": it keeps its width, at most half of the card, and breaks a longer word, hyphenated in
  the language of the page.
- `ui-tabs` no longer makes `@angular/aria` 22.3 warn "ngTabPanel must have an ngTabContent structural directive to
  render." for each of its panels in development. The panels still render their content right away.

## 22.4.0

### Breaking changes
- The default placeholder of the date inputs names the parts of a date, like `MM/DD/YYYY` or `TT.MM.JJJJ`, instead of
  showing an example date. Update tests and screenshots that read it, or set `placeholder` to keep a text of your own.
- `ui-pricing-card` lines up in a subgrid: next to each other in a grid, the cards of a row share four of its rows, so
  their prices and actions stand at the same height. Place pricing cards in a grid, not in a flex container.
- `InputConfig` has the new key `datePlaceholderParts`, and its `errorMessages` the new key `dateNotAllowed`, with
  `InputControlError` the new member `'dateNotAllowed'`. Code that builds a complete `InputConfig` by hand has to add
  them; `provideInputConfig` takes a partial config as before.

### Features
- `@service-soft/ui/board`: a board of columns and cards, moved by dragging, with Alt and the arrow keys or with the
  menu of a card, each move announced to screen readers. Needs the optional peer `@angular/cdk`.
- `@service-soft/ui/count-badge`: a number badge, inline or on a corner, hidden at 0 and capped with `max`, like `99+`.
- `@service-soft/ui/markdown`: renders markdown with the optional peer `marked`. Html in the markdown shows as text and
  links open in a new tab.
- `ui-card-media` and `ui-step-media`: media at the top of a card, up to its edges, and inside a step.
- `ui-rich-text` styles its projected content when it gets no `html`.
- `ui-input-date`: `filter`, the days that can be chosen, which the calendar doesn't offer otherwise, and `times`,
  `minTime` and `maxTime` of a date and time.
- `ui-input-select`: `clearable`, whether the list has the empty option, for a select that always has a value without
  being required.
- `ui-input-select`: `action`, a last entry of its list that does something else than choosing an option, like adding
  the one that is missing. It stays below the options while the user scrolls and searches, also when none fits, and
  `(actionChosen)` emits once they choose it.
- `ui-input-slider`: `formatValue`, the text of its number, which screen readers read as its value.
- `ui-table`: `rowColor`, the tint a row is drawn on, and the type `TableRowColor`.
- `ConfirmDialogData.confirmation`: a checkbox the user checks before they can confirm.
- Form drafts: `clearOnSubmit`, `clear()` and `exportAs: 'uiFormDraft'`. Fields that appear later are filled from the
  draft, and the draft of a hidden field is kept.
- `SpamProtectionComponent.getValue()`, to send the honeypot to the server.
- Logo cloud: `invertInDark` per logo.
- The utility `surface-page` in the theme.
- `InputConfig.datePlaceholderParts` and the type `InputDatePart`, to name the parts of the date placeholder.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
- The components import each Font Awesome icon from its own file, so a page only loads the icons it shows. Those files
  are CommonJS: add `@fortawesome/free-solid-svg-icons` to `allowedCommonJsDependencies` of your app to silence
  Angular's warning.

### Fixes
- `on-surface-variant` is a little darker in light mode and a little lighter in dark mode, so secondary text in a
  colored row of `ui-table` meets 4.5:1 on the tint of every color. It missed it on all of them in light mode and on
  the warning tint in dark mode.
- `ui-input-chips` opens its list for options that arrive after the text that asked for them, like the results of a
  search on a server, like `ui-input-autocomplete` does. It stayed closed until the user typed again.
- The calendar of the date inputs opens on a month within `min` and `max` when there is no value, instead of on the
  current month, where it offered nothing to choose when today is outside of them.
