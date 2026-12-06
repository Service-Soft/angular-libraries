# Changelog

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.
- `canUpdate` and `canDelete` of `OneToManyPropertyMetadata` are `RelationCondition<object>`s instead of `boolean`s,
  and `canCreate` a `RelationCreateCondition`: code that reads them has to resolve them with the injector of the field,
  and the first two for an entity.
- `columns` of `OneToManyPropertyMetadata` are `ResolvedRelationColumn`s instead of `string`s: code that reads them
  takes the `key` of an object.
- `@angular/cdk` is a new peer dependency: install it. The fields of an array of strings of several lines drag their
  items with it, and the build resolves every kind of field, so it needs it even when your entities have none of them.
- `EntityArrayFieldConfig` has the new key `emptyLabel`. Code that builds the whole config by hand has to add it.

### Features
- A string is a select of its options with `displayStyle: 'dropdown'`, and an option of a string is `{ label, value }`
  as well, a `StringOption`, for a text shown by a label of its own, like the id of a connection by its name, from
  `options` or `loadOptions`. `EntityUtilities.resolveStringOptions` gives a plain option its label.
- A relation to many entities opens each of them read-only, and deletes it, by a function of it and the injector of
  the field: `canUpdate` and `canDelete` of `@Property.oneToMany` take a `RelationCondition`, like
  `(invoice, injector) => invoice.issuedAt == undefined && injector.get(AuthService).hasPermission('invoices.write')`,
  and `canCreate` a function of the injector, so the permissions of the user decide.
- `actions` of `@Property.oneToMany` makes the items of the menu of actions at the heading of the dialog that edits one
  of the other entities, with the injector of the field: `actions: injector => [{ label: 'Send', run: invoice => injector.get(InvoiceService).send(invoice) }]`.
  A read-only form shows none.
- `after` of an `EntityAction` says what follows it, for an action that changes the entity: `'close'` closes the
  dialog, which then answers the entity, so its table loads its page again, or goes back from the page, and `'reload'`
  loads the entity again and shows it as the server has it now, asking `canUpdate` and `canDelete` again. The editor
  emits `reloaded` and `closeRequested` for them.
- `EntityRouteUtilities.resolveRoutes` takes a function, an `EntityRouteOptionsFactory`, instead of the options as
  well: it runs in the injection context of the page each time it opens, so what the page offers can depend on the
  permissions of the user who is logged in then. The pages then have no titles of their own. `ENTITY_PAGE_OPTIONS_FACTORY`
  of `@service-soft/ngx-entity/service` holds it.
- `readonly` and `canDelete` of `EntityDialogService.edit` take an `EntityCondition` as well, asked again for the
  entity an action loaded again.
- The actions of the editor are items of a menu at its heading instead of buttons next to Delete, so they don't crowd
  the buttons that save and leave. Its button is labelled `actionsLabel` of `provideEntityFormConfig`.
- `EntityAction` and `EntityActionConfirm` are exported by `@service-soft/ngx-entity/entity` as well, where a relation
  declares its actions. `@service-soft/ngx-entity/service` still exports them.
- `columns` of `@Property.oneToMany` takes a `RelationColumn`: the key of a property, as before, or
  `{ key, label?, value? }` with a label and a text of its own, like a summary of an object, as the table of the
  relation takes it. `columns` of `OneToManyPropertyMetadata` holds them as `ResolvedRelationColumn`s.
- The strings of an array show as fields of several lines with `items: { type: 'string', displayStyle: 'textarea' }`,
  like the paragraphs of a text: each with a button that removes it, a button that adds one, and a handle that drags
  an item into another place, whose menu and alt with the arrow keys up and down move it as well. The field kind
  `textareaArray` of `@service-soft/ngx-entity/field-textarea-array`, which drags with `@angular/cdk`. The label of the array shows once, above the fields, which screen readers name with its position, like
  "Paragraphs 2". A problem the server found with the array shows below them, and read-only without an item it says
  so, like a table. Its texts are `itemLabel`, `moveLabel`, `moveHint`, `moveUpLabel`, `moveDownLabel` and
  `emptyLabel` of the `EntityArrayFieldConfig`. The decorator refuses such items with `enum`, `options`, `loadOptions`
  or `restrictToOptions`.
- `FormTestingUtilities.findLabelledTextarea` of `testing/form` finds a field of several lines by its label.

### Bug fixes
- The editor shows no changes for the entity it created once it gets it, like a page that has none until the editor
  creates it and edits it from then on: what it saved starts again with every entity it gets.
- `closeRequested` of the editor, and with it the dialog, answers the entity the action ran with, which a field may
  have replaced, instead of the one the editor got.
- The heading of the editor is as high as the button of its actions, with or without them, so every form starts at
  the same height, and a long word in it wraps.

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
