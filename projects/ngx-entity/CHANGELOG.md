# Changelog

## 22.4.0

### Breaking changes
- `@angular/aria` ^22.2.0 is a new peer dependency: install it.
- The peer `zibri-contract` is `^3.3.0`, was `^3.1.0`, like in every library of `@service-soft`.
- `entity` of `BaseEntityFieldDirective` and `EntityFieldComponent` is a `model()` instead of an `input()`, so a field
  can replace the whole entity. Bindings keep working; a field that declares `entity` itself has to declare it as a
  `model.required()`.
- `PropertyPosition.tab` is `number | 'last'`. Code that reads it as a number has to handle `'last'`.
- The display styles and `EntityFieldKind` have new members, and the metadata of string, number and chips array
  properties has the new keys `enumLabels` and `autocomplete`. Exhaustive switches over them, and code that builds the
  metadata by hand, have to add them.

### Features
- `enumLabels` for enums of strings, numbers and chips: the labels show in selects, chips, table cells and filters.
  Type `EnumLabels`.
- The display styles `'segmented'` and `'cards'` for enums, the second one with
  `@service-soft/ngx-entity/field-cards`.
- `autocomplete` for string properties.
- Every field passes the name of its property to its native control as `name`, for form drafts and the autofill of the
  browser.
- `position.tab: 'last'`.
- A field can replace the entity: `(replaced)` of `ngx-entity-form` and `ngx-entity-form-rows`, and the editor treats
  the replaced entity as saved.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
