# Changelog

## 22.4.0

### Breaking changes
- `@angular/aria` ^22.2.0 is a new peer dependency: install it.
- `@fortawesome/free-solid-svg-icons` ^7.3.1 is a new peer dependency, which `@service-soft/ui` needs already.
- The editor, and with it the dialogs and pages, only enables Save once the user changed a value.
- `EntityFormConfig` has the new keys `viewTitle`, `closeLabel`, `deleteLabel`, `changesLabel` and `changesTitle`. Code
  that builds the whole config by hand has to add them.
- `canDelete` of `ngx-entity-table` is an `EntityCondition<T>` instead of a `boolean`: code that reads it has to resolve
  it for an entity.
- The peer `zibri-contract` is `^3.3.0`, was `^3.1.0`, like in every library of `@service-soft`.
- `entity` of `BaseEntityFieldDirective` and `EntityFieldComponent` is a `model()` instead of an `input()`, so a field
  can replace the whole entity. Bindings keep working; a field that declares `entity` itself has to declare it as a
  `model.required()`.
- `PropertyPosition.tab` is `number | 'last'`. Code that reads it as a number has to handle `'last'`.
- The display styles and `EntityFieldKind` have new members, and the metadata of string, number and chips array
  properties has the new keys `enumLabels` and `autocomplete`. Exhaustive switches over them, and code that builds the
  metadata by hand, have to add them.
- `PropertyMetadata` has the new members `FilePropertyMetadata` and `ManyToManyPropertyMetadata`, and `EntityFieldKind`
  the new members `'file'` and `'references'`. Exhaustive switches over them have to add them.
- The metadata of string, object and string chips properties has the new key `loadOptions`, and the one of numbers
  `options` and `loadOptions`. Code that builds the metadata by hand has to add them.
- `EntityOfflineWrites.resolveWriteContext` takes the json values of a multipart body as a third parameter. An
  implementation of your own has to pass them on as the `body` of the `OFFLINE_REQUEST_METADATA`.
- `@angular/platform-browser` ^22.2.0 is a new peer dependency, which every Angular app has already.
- `EntityDialogEditOptions` is generic in the entity, and its `title` may be a function of it. `EntityFormConfig`,
  `EntityTableConfig`, `EntityDialogConfig` and `UnsavedChangesConfig` have new keys, see the features. Code that builds
  them whole by hand has to add them. The table's protected `create()` is `startCreating()`.
- An array refuses an item it has already, compared by its value, unless `allowDuplicates` is true. The metadata of
  every property has the new key `change`, of numbers `step` and `formatValue`, of booleans `trueLabel` and
  `falseLabel`, of dates `filter`, `times`, `minTime` and `maxTime`, of date ranges `filter`, `startBefore`, `endAfter`,
  `startLabel` and `endLabel`, of date array items `filter`, of arrays `allowDuplicates`, of objects `omit` and of
  custom properties `isEqual`, and `EntityArrayFieldConfig` the new key `duplicateError`. Code that builds them by hand
  has to add them.
- The page leaves with a Back button at its top, which warns of unsaved changes, instead of a Cancel button next to
  Save. `EntityFormConfig` has the new keys `backLabel` and `unsavedChangesLabel`. Tests that click Cancel on a page
  click Back. An entity the page shows read-only has `viewTitle` as its heading and the title of its tab, not the
  titles of the route.

### Features
- Form and table features of ngx-material-entity:
  - `EntityAction`s, buttons of the editor next to Delete, with `enabled` and a question: `editActions` of the table,
    `actions` of the editor, of `EntityDialogService.edit` and of the routes.
  - `create` of the table apart from `edit`, and `edit` and `create` of `provideEntityTableConfig` for every table.
  - Buttons of your own in the actions of the table, with the attribute `entityTableAction`.
  - `rowColor` of the table, with `rowColor` of `ui-table`.
  - `editTitle` of the table, of `EntityDialogService.edit` and of the routes as a function of the entity.
  - `confirmCreate` and `confirmSave` of `provideEntityFormConfig`, `confirmDelete` and `deleteConfirmation` of
    `provideEntityDialogConfig`, `confirmImport` of `provideEntityTableConfig`, and `ask` of
    `provideUnsavedChangesConfig`.
  - `omit` of the form and the editor.
  - The page shows a spinner while it loads, goes back when its entity can't be loaded, and its buttons stay at the
    bottom of the screen.
  - `filter` and `details` of a relation to one entity, `canCreate`, `canUpdate` and `canDelete` of a oneToMany, and
    `addLabel`, `addTitle` and `editTitle` of an array of objects.
- Field options of ngx-material-entity: a slider's `step` and `formatValue`; the boolean display style `'dropdown'`
  with `trueLabel` and `falseLabel`, and `provideEntityBooleanFieldConfig`; a date `filter` for the days that can be
  chosen, and `times`, `minTime` and `maxTime` of a datetime; a date range's `startBefore`, `endAfter`, `startLabel` and
  `endLabel`; `allowDuplicates` of arrays; `change` of every property, which changes other values with it; `omit` of an
  inline object; and `isEqual` of a custom property.
- The editor shows how many fields the user changed next to Save, and lists them in a popover.
- What the user may do with an entity: `canDelete` of the table takes a function of the entity, and the new `canUpdate`
  opens an entity the user may not change read-only. The dialog that edits an entity deletes it as well. The pages get
  both from the new `canUpdate` and `canDelete` of `EntityRouteOptions`, through `ENTITY_PAGE_OPTIONS`.
- `readonly` of `ngx-entity-form`, and `readonly`, `canDelete`, `showCancel` and `(deleteRequested)` of
  `ngx-entity-editor`.
  `EntityDialogService.edit` takes `EntityDialogEditOptions` with `readonly` and `canDelete`.
- The table of a oneToMany in a read-only field opens its entities read-only, without creating or deleting them.
- `Property.file` for a file zibri keeps in a file store, with `@service-soft/ngx-entity/field-file`. Its value is an
  `EntityFile`, the `FileReference` of the server or a chosen `File`. The `EntityService` writes an entity with files in
  multipart bodies, built by the new `EntityFormDataUtilities`, also offline, where ngx-pwa keeps the files.
- `Property.manyToMany` for a relation through a join table, with `@service-soft/ngx-entity/field-references`, chips of
  the entities its service finds by their label. The service sends it as their ids, `[{ id }]`, by the new
  `EntityUtilities.resolveWithRelationIds`.
- `options` and `loadOptions` of numbers make a select of labelled numbers, `NumberOption`, without an enum.
- `loadOptions` of autocomplete strings, object selects and string chips, an `EntityOptionsLoader` that loads their
  options, like from the server, once when the field shows. `resolveLoadedOptions` of `BaseEntityFieldDirective` does
  the same for a field of your own.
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
