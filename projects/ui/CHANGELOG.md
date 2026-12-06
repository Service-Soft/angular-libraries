# Changelog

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
