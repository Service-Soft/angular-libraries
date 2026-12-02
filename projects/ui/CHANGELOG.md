# Changelog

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
