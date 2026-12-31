# Changelog

## 22.5.1

### Breaking changes
- `BasePropertyMetadata` and `EntityFormField` have `locked`: code that builds them by hand adds `locked: false`.
- `ngx-entity-row-actions` shows three or more actions as the items of a menu behind one button, named by
  `rowActionsLabel` of `provideEntityTableConfig` and the first value of the row, instead of a button each. One or
  two stay buttons.
- The button of a row that deletes its entity is an icon, named like before.
- `displayName` and `description` of `BasePropertyMetadata` are `PropertyText`s, a text or a function that resolves
  it: code that reads them resolves them with `EntityUtilities.resolveText(text, injector)`.
- `EntityTableUtilities.resolveColumns` takes the injector of the table as its last argument.
- `min` and `max` of `NumberPropertyMetadata` are a `NumberBound`, a number or a function of the entity: code that
  reads them resolves a function with the entity. A slider still needs numbers, which the decorator says.
- An `EntityDefinition` has the rules of the entity as a whole in `validate`: a definition written by hand adds
  `validate: []`.
- A field of your own that declares an `injector` of its own drops it: `BaseEntityFieldDirective` has a protected one.
- `EntityAction` is an `EntityRunAction` or an `EntityActionWithForm`, which has no `run`: code that runs actions
  itself runs them with `EntityActionService` of `@service-soft/ngx-entity/action`. Lists of actions are unchanged.
- The filter of an enum the filter config names with `oneOf` is a multi select, whose value is the list of the chosen
  members, instead of a select of one.
- An array of strings or numbers whose items can only be chosen, of an enum or with `restrictToOptions`, is the new
  field kind `multiSelect` of `@service-soft/ngx-entity/field-multi-select`, a dropdown whose options a click chooses
  and unchooses, instead of chips. The chips field only takes typed items, with the options as suggestions: a field of
  your own that replaced `chips` for such arrays replaces `multiSelect`.
- The field of a relation to one entity is a searchable `ui-input-select`, and the one of a manyToMany a searchable
  `ui-input-multi-select`, instead of an autocomplete and chips, as `ui-input-autocomplete` only takes free text now and
  `ui-input-chips` only typed values. A string with `displayStyle: 'autocomplete'` and `restrictToOptions` is a
  searchable select, the kind `select`, instead of the kind `autocomplete`.
- `EntityArrayFieldConfig` has the new keys `shapeLabel` and `valueLabel`. Code that builds the whole config by hand
  has to add them.
- `EntityPageOptions` has the new key `scope`: code that builds them by hand, like a provider of
  `ENTITY_PAGE_OPTIONS`, adds `scope: undefined`.
- `EntityFormConfig` has the new keys `conflictLabel` and `useTheirsLabel`. Code that builds the whole config by hand
  has to add them.
- `EntityFormField` has the new key `alignWithInputs`, and the metadata of strings and numbers the new key
  `placeholder`: code that builds them by hand adds `alignWithInputs: false` and `placeholder: undefined`.
- `EntityFormField` has the new key `array`, `ArrayPropertyMetadata` the new keys `minItems`, `maxItems` and
  `summary`, the metadata of object items the new key `displayStyle`, and `EntityArrayFieldConfig` the new keys
  `minItemsError` and `maxItemsError`: code that builds them by hand adds `array: undefined`, `minItems: undefined`,
  `maxItems: undefined`, `summary: undefined`, `displayStyle: 'table'` and the two messages.
- `EntityUtilities.resolveCondition` and `resolveDescription` take the injector the function runs in, and the object
  the property is on as an optional last argument: `resolveCondition(condition, values, injector, parent?)`. A
  function of a property that takes the entity is typed `(entity, parent?: object)`: one written for a single argument
  still compiles.
- Every function of a property, of an action and of a relation runs in the injection context of the view that uses it,
  so the helpers that run them take its injector: `EntityUtilities.resolveMinItems`, `resolveActionLabel`,
  `resolveActionConfirm` and `resolveWithoutEmptyObjects` take it as a new argument, `resolveDefaults`,
  `resolveDefaultValue` and `validateEntity` need it, `EntityTextUtilities.resolveText` and `resolveItemText` take it
  as their last argument, and `EntityFormUtilities.resolveTabs` after the values. In a component, pass
  `inject(Injector)`.
- `canCreate`, `canUpdate`, `canDelete` and `actions` of a oneToMany no longer get the injector of the field as their
  last argument, as they run in its injection context: `(invoice, injector) => injector.get(AuthService)…` is
  `invoice => inject(AuthService)…`, and `actions: injector => […]` is `actions: () => […]`.
- `allowedMimeTypes` of `@Property.file` is `allowedFileTypes`, which takes what the native `accept` takes: rename it.
  Next to mime types and groups like `'image/*'` it takes extensions like `'.pfx'`, for a type browsers report
  differently or not at all.
- `step` of a number is a number or a function of the entity and the object it is on, like `min` and `max`: code that
  reads it from the metadata resolves a function. A slider still needs a number, and throws for a function.
- `addLabel`, `addTitle` and `editTitle` of the items of an array are a `PropertyText`, a text or a function that
  resolves it in the injection context of the field, like a translated text: code that reads them from the metadata
  resolves a function with `EntityUtilities.resolveText`.
- `EntityDefinitionsConfig` has `components`: code that builds one by hand adds `components: {}`.

### Features
- `components` of `provideEntityDefinitions`, the component of each custom field a definition the api serves names, by
  that name, like `{ color: async () => (await import('./color-field.component')).ColorFieldComponent }`. Several
  `provideEntityDefinitions` in the same injector add up, like the one of a library beside the one of the app.
- A field of your own that is empty at times leaves no gap in the form with the attribute `data-entity-field-optional` on the
  element that is empty then.
- `change` of a property gets the values before the change as its second argument, which tell what changed inside of an
  object.
- `change` of a property may return a promise of the values it changes, like what the server reads from a file the
  user chose: the form merges them into the values it has once it resolves, unless the property changed again
  meanwhile, and is not stable until then. An error it rejects with goes to the `ErrorHandler`.
- `injector` of the options of `EntityDialogService.create` and `edit`: the form injects from it, like a text of a
  property or the service of a relation provided on the route that opens it. The table, the action forms and the
  dialog of an item of an object array open with the injector of their component. So the context of a form, what it
  needs to know beside its values, is a service the view that opens it provides, which the functions of its
  properties inject, see the README.
- A `description` that resolves an empty text shows no hint, and describes its input by none.
- `locked` of every property, a boolean or a function of the entity: whether the value of an entity that exists
  isn't the one it has, like personal data the user may not read, which the server answered masked or not at all. The
  form that edits the entity shows the field read-only and finds no problem of a rule at it, and `update` of
  `EntityService` never sends it; the form that creates an entity lets the user fill it in. An entity of a definition
  takes it from `locked` of the definition.
- A condition of a property, like `readonly`, `required` or `display`, gets whether the form creates the entity or
  edits it, an `EntityFormMode`, as its third argument: `readonly: (task, _, mode) => mode === 'update'`.
  `EntityUtilities.resolveCondition` takes it as an optional last argument.
- Rows of objects: an array of objects with `displayStyle: 'rows'` in its `items` shows each object as a row of its
  fields in the form, with a button that removes it and one that adds a row and focuses it, like the lines of a
  journal entry. A new entity starts with the rows the array needs. The rules of the class of a row run live, and a
  problem the server found inside a row shows at its field. The `description` of the array is an info button beside
  its label, like the hint of an input, or the text below the rows with `hintDisplay: 'text'` of the inputs.
- `divided` of rows of objects draws a line between them, for objects whose fields span several lines. On small
  screens, where the fields stack, there is one either way.
- A `StringOption` has a `description`, which shows below its label in the list, like what it means to choose it.
- `minItems` and `maxItems` of an array, like zibri's, which every field of an array holds it to: it adds no item
  beyond the most, removes none below the fewest, and shows an error while it holds fewer or more. Each is a number or
  a function of the entity that runs in the injection context of the field, like `maxItems: () =>
  inject(BankService).accounts().length`, which `EntityUtilities.resolveNumberBound` resolves; a definition references
  its callback.
- `summary` of an array, a function of the entity that returns labels and values the field shows below its items,
  like a total.
- A function of a property of an item of an array gets the object the array is on as its second argument, like
  `readonly: (line, entry) => entry?.posted === true`.
- `step` of a number sets the steps of its input, not only of a slider, like `step: (line, entry) => 0.01` for the
  cents of the currency of an entry. The input of a number without one takes any decimal, and an integer whole ones.
- `ngx-entity-editor` merges the entity it gets again, like after someone else saved it, instead of starting its form
  again: the values the user changed stay, the others show what was saved, and a value both changed shows what was
  saved meanwhile at its field, with a button that takes it. `conflicts` of `ngx-entity-form` shows them for a form
  of your own. After saving, the editor takes the entity the server answered as what it compares against.
- `loadOptions` loads the options again when a signal it read before it awaited anything changes, like the tasks of
  a board a service holds.
- `searchable` of the strings or numbers of an array that is a multi select lets the user search its options by typing.
- `rows` of a string with `displayStyle: 'textarea'` is how many lines its field shows at least.
- `showHeading` of `ngx-entity-editor` leaves out its heading, for a page whose own heading names the entity.
- `EntityTextUtilities.resolveLoadedText` shows a value of options that load by the label of its option.
- `labelLevel` of `ngx-entity-table` makes its label a heading of that level, like `labelLevel` of `ui-table`, which
  looks like a heading of that level.
- `saveLabel` and `confirm` of `ngx-entity-editor`, and of the options of `create` and `edit` of `EntityDialogService`:
  the label of the button that saves, and a question before saving, whatever `confirmCreate` and `confirmSave` say.
- `color` of the form of `formAction` colors its submit button, like `'error'` for an action that can't be undone.
- `callouts` of the form of `formAction`: boxes of `ui-callout` below its paragraphs, each with a `tone`, a `heading`
  and its `text`, like a warning that only applies to some entities. `EntityActionCallout` is their type.
- A form runs the rules of its class, `@ValidateCustom` included, in its injection context, so they can `inject()`;
  `EntityUtilities.validateEntity` takes an optional `Injector` for the same.
- `searchOptions` of a string searches its options with what the user types, like on the server, for more of them
  than an answer holds, like the invoices of years: a moment after they stopped typing, and again with
  `loadOptionsDependsOn`, which empties the value. The field is a searchable select of what it found, and keeps the
  label of the chosen option. `loadOptions` still searches the options it loaded in the browser.
- `min` and `max` of a number take a function of the entity, like what is still open of a payment.
- The `options` and `loadOptions` of the strings of an array take `{ label, value }` as well, like those of a string:
  the multi select and the chips show the label, a table the label of a fixed option.
- `EntityServerChanges` of `@service-soft/ngx-entity/field-base`: a field of your own that saves a change on the
  server right away calls `markChanged()`, and the dialog of its editor closes with the entity loaded again.
- The fields of `ngx-entity-form` are `--spacing-form-field` of `@service-soft/ui` apart, 1rem in both directions,
  were 0.5rem from one row to the next. The buttons of `ngx-entity-editor`, of the dialog of an action with a form
  and of the dialog of an item of an array are `--spacing-form-actions` below the form, 1.5rem. Requires
  `@service-soft/ui` 22.5.1.
- Entities listed below another one, like the recurring tasks of a project: `EntityService` takes their scope as its
  fourth type, and `resolveCollectionUrl(scope)` makes the url `resolvePage`, `create` and `import` send to, the
  `baseUrl` by default. `ngx-entity-table` takes it as `scope`, loads again when it changes and passes it on to its
  dialogs, `EntityDialogService.create` takes it as `scope`, `ngx-entity-editor` as an input, and the page that creates
  an entity from `scope` of the options of its routes, a function of the params of the routes.
- `bulkActions` of `ngx-entity-table`: `EntityBulkAction`s, the items of a menu above the table of what can be
  done with the selected entities, each with the entities it `appliesTo`, a question and a color. `deleteSelected`
  adds one that deletes the selected entities `canDelete` allows. New texts of `provideEntityTableConfig`:
  `bulkActionsLabel`, `deleteSelectedLabel`, `deleteSelectedTitle`, `deleteSelectedParagraphs` and
  `bulkCancelLabel`.
- `icon` of an `EntityAction`: a single action of a row shows it in place of its label, and an item of the menu of
  a row or of the editor before it. `icon` of an `EntityBulkAction` does the same in the menu of the selected
  entities, and the one `deleteSelected` adds has the icon of deleting.
- `placeholder` of `@Property.string` and `@Property.number`, a text or a function of the values of the form that
  resolves it: what an empty field says, like what an optional select means while nothing is chosen, or the value an
  empty text takes from elsewhere, which the values tell. A field of one line shows it as well as a select.
- A checkbox or switch next to inputs in the row of a form lines up with their boxes rather than with their labels.
- `shown` of an `EntityAction` leaves it out for an entity it doesn't apply to, in the rows and in the menu of the
  editor; `enabled` still disables one that can't be done right now. `formAction` passes both on.
- `paginated` of `ngx-entity-table`: false shows the first page alone, without the pagination and the filters of the
  columns, like a short list on a dashboard.
- `(changed)` of `ngx-entity-table` emits once it created, changed or deleted an entity, imported some, or ran an
  action of a row with `after`, like to load what depends on the entities again.
- `deleted` of the options of `EntityDialogService.edit` is called once the user deleted the entity from the dialog.
- A column filters by a property inside its object property with a path as the key of its filter, like
  `{ key: 'supplier', filter: { key: 'supplier.name' } }`, by the type of that property. The filter config names it
  inside the object, `{ supplier: { name: 'iLike' } }`, and the request sends it so.
- The question before deleting names the entity: `deleteTitle` and `deleteParagraphs` of the table, of the options of
  `EntityDialogService.edit` and, as `title` and `paragraphs`, of `EntityDialogService.delete` take a text or a
  function of the entity, like ``task => `Delete "${task.title}"?` ``. `delete` takes the new
  `EntityDialogDeleteOptions` in place of `EntityDialogOptions`.
- `notifyChanges` of `provideEntityFormConfig`, off by default, has a snackbar say `createdMessage` (`'Created.'`),
  `savedMessage` (`'Saved.'`) or `deletedMessage` (`'Deleted.'`) once the editor created or saved an entity or
  `EntityDialogService` deleted one, for changes the page doesn't show by itself.
- A `description` that is a function gets the values of the form, so the hint below a field follows them, like what
  the url of the kind of server chosen looks like. `EntityUtilities.resolveDescription` resolves one for your own code.
- Spinners where the user waits: Save of the editor while it saves, with the text of the new `savingLabel` of
  `provideEntityFormConfig` next to it (`'Saving…'`), which a table (`savingLabel`) and `EntityDialogService` (the
  option `savingLabel`) say for their dialogs, like `'Testing the connection…'`; the button of the actions of the editor
  and of a row action while it runs; the submit button of the form of an action. The question of deleting, and of an
  action without a form, waits for it with a spinner in its button, and stays open when the server refuses it.
- `displayName`, `description` and `default` of a property may be functions that run in the injection context of the
  form or table, like `() => inject(BANK_CONFIG).labels.iban`, so a library takes the texts and values the app
  configures. `EntityUtilities.resolveDefaults` takes the injector to run them in.
- Every other function of a property runs in the injection context of the form or table as well, like `display`,
  `required`, `readonly`, `min`, `options`, `filter` and `change`, so a condition can ask what the app knows beside the
  values, like `required: () => inject(SettingsService).strictReferences()`. So do the functions of actions, like
  `run`, `enabled` and `confirm`, which can `inject()` before they await anything, and the columns of a table with a
  text of their own. Only `shape` of a oneOf and `isEqual` of a custom property are plain functions of the values.
- `tabName` of a position is a text or a function that resolves it in the injection context of the form, like a
  label the app configures for a class written in code. A definition names its tabs by texts as before.
- `validate` of a string: a rule of your own, like the check digits of an IBAN, which runs in the injection context of
  the field and gets a text that isn't empty and the values of the form.
- `paged = false` of an `EntityService` for a route that answers every entity as an array: it is filtered, ordered and
  paged in the browser, by `EntityListUtilities`. `resolveListParams` turns a page query into the params of the request,
  to override for a route that takes params of its own instead of the json `filter` and `order`.
- `createTitle` of `ngx-entity-table`: the button that creates an entity and the heading of its dialog.
- Entities an api defines: `EntityDefinitionUtilities.resolveEntityClass` turns an `EntityDefinition` of
  `@service-soft/entity-form-definitions` into a class the forms and tables take, with the callbacks and the entities of
  relations the app gives with `provideEntityDefinitions`. The types of the metadata are those of
  `@service-soft/entity-form-definitions`, which ngx-entity depends on now, unchanged for an app.
- `provideEntityDefinitionCheck` checks at startup that the callbacks of the app fit the definitions of a zibri api,
  and that the app has every component their custom fields name, through the check route of its
  `EntityDefinitionController` (zibri 3.5).
- The size of the dialogs that create and edit an entity: `size` and `fullHeight` of `provideEntityDialogConfig`
  (`'lg'` and `false` by default), of the options of `EntityDialogService.create` and `edit`, and the inputs
  `dialogSize` and `dialogFullHeight` of `ngx-entity-table`.
- `align` of a column of `ngx-entity-table`, for a column whose `value` or `cell` shows a number of its own, like an
  amount.
- Actions with a form: `formAction` builds an action that asks for values in a dialog before it runs, like the date
  and the reason of a reversal, typed by the class of the form, which may be loaded, like the definition of a request
  body an api serves. Its question comes after the form, and the problems of values the server refused show at their
  fields. Cancel closes it right away, or asks about changed values with `confirmDiscard` of the form or
  `confirmDiscardActionForm` of `provideEntityFormConfig`. The form is the new entry `@service-soft/ngx-entity/action-form`, loaded once such an action runs, and
  `EntityActionService` of `@service-soft/ngx-entity/action` runs any action from a component of your own.
- `ngx-entity-row-actions` of `@service-soft/ngx-entity/table`: `EntityAction`s as buttons in the template of the
  actions of a row of `ngx-entity-table`, with their question, form and `enabled`, named with the first value of the
  row; the table loads its page again once one with `after` ran. They load what runs them only when one runs.
- `label` of an `EntityAction` may be a function of the entity, like `user => user.deactivated ? 'Activate' : 'Deactivate'`.
- `confirm` of an `EntityAction` may be a function of the entity as well, which asks nothing for an entity it resolves
  undefined for; its `color` is the color of the button that confirms, like `'error'` for one that takes something
  away, and `cancelLabel` the label of the one that cancels. `name` of an action names its button in a row for screen
  readers in place of its label and the name of the row.
- `loadOptionsDependsOn` of a string, number, object or the strings of an array: the keys of the entity, typed by its
  class, whose change loads the options of `loadOptions` again, like the connections of the kind the user chose. A
  select or multi select empties what the new options don't offer; chips and an autocomplete keep what was typed.
- `Property.oneOf`: a value that is one of several named shapes, each what a string, number, boolean, date, date range,
  object or array property takes. With `shape: entity => …` the entity picks the shape and the form shows its field in
  the place of the property; without it the value is zibri's `{ shape, value }`, and the form shows a select of the
  shape, `shapeDisplayName` and `shapeLabels`, before the field of the value. A changed shape starts with its default,
  or with the value it had while the form showed it before. `EntityUtilities.resolveOneOfShape` resolves the shape a
  value is, and `resolveDefaultValue` the value a property starts with. The definitions of `oneOf` convert as well.
- Arrays of oneOf items, `items: { type: 'oneOf', shapes }`, each zibri's `{ shape, value }`: a table of their shapes
  and values, whose dialog asks for the shape before the field of the value. `shapeLabel` and `valueLabel` of
  `provideEntityArrayFieldConfig` label its columns, and `EntityUtilities.resolveOneOfItemClass` makes the class the
  dialog edits an item with.
- Rules of an entity as a whole: the `withRule` of the callbacks of an entity, which its definition references, with
  the messages of its codes `translate` gives them with `$localize`, is kept by the class `resolveEntityClass` makes,
  and `EntityUtilities.validateEntity` runs it. `callbacks` take no set whose rule isn't translated. `ngx-entity-form`
  runs it live once every field is valid, shows a problem with a `property` at its field and one of the entity as a
  whole in an error above the buttons that save, which screen readers announce, and doesn't submit while it finds one.
  A problem of the server whose key no field has shows there as well, until the user changes a value.
- `@ValidateCustom(rule)` of `@service-soft/ngx-entity/entity` gives a class written by hand a rule of the entity as
  a whole, which the classes extending it keep as well.
- The rows of `ngx-entity-form` track their fields by `valueKey`, the path of their value.
- More filters of `ngx-entity-table` from the filter config: `range` of a number or a date is a range of numbers or of
  days, and a relation to one entity whose joinColumn the config names with `equals` or `oneOf` filters by it, with
  the first `RELATION_OPTIONS_LIMIT` entities of its service, by their `label`, to choose from. `filter: { key,
  options }` of a column filters by another key, with options it loads in the injection context of the table.
  `EntityTableUtilities.resolveFilter` takes the keys the columns filter by, from `resolveFilterKeys`.
- The placeholders of personal data: `EntityService` asks zibri where the texts of its answers hold a pseudonym, a
  mask or `[redacted]`, by `PERSONAL_DATA_PLACEHOLDERS_HEADER` in `headers`, and the fields of strings, of several
  lines and of the items of an array of them show them as badges an edit only deletes as a whole. A field of your own
  reads them from `personalDataPlaceholders` of `BaseEntityFieldDirective`.
- `loadBeforeEdit` of `EntityService`, false by default, loads the entity of a row with `resolveById` before the dialog
  that edits it opens, for a list that answers less of it, like without what an action of the dialog depends on.

### Fixes
- `change` of an array that shows as rows, or of an inline object, also runs once the user changes a value inside it,
  like the amount of a line. It only ran once a row was added or removed.
- The buttons of `ngx-entity-editor` in a `ui-dialog` stick to its bottom edge while a long form scrolls, over its
  padding (`sticky-bottom` of the theme of ui 22.5.1): a strip of the fields showed below them.
- `placeholder` of a number and of a password shows in its input while it is empty, like the VAT its net and rate
  make, or dots for the PIN of a certificate the server keeps but never answers. It only showed in the input of a
  string.
- The field of a password takes `autocomplete` of its property, like `'off'` for the PIN of a certificate, which a
  password manager shouldn't offer to save; `'new-password'` without one, as before. Its input has the name of the
  property, like the one of every other string.
- The dialog that creates or edits an entity focuses its first field once the form rendered it. It opened with the
  focus on Cancel, as the fields load after the dialog opened. One that only shows the entity, or in which the user
  already pressed a key or clicked, keeps the focus where it is.
- A form runs the rules of its class only once every field that needs a value has one. A field whose component was
  still loading, or one of its own without a required input, let a rule run on an entity without that value before.
- The dialog of an entity whose has-many table created, changed or deleted another entity closes with the entity
  loaded again, also when the user cancels, so the table that opened it loads its page again and shows what changed,
  like the number of the other entities. It answered `undefined` before, and the table showed the entity as it was.
- The fields of a form with tabs start 1rem below the tabs, the padding of the panel of `ui-tabs`, instead of twice
  that.
- The buttons of a row of `ngx-entity-table` stay in one line, so their column is as wide as they are, instead of
  stacking. A stacked table on a small screen still wraps them.
- The buttons of the items of an array field that change and remove them are icons, named like before.
- The editor (dialogs and pages) lists the changed fields only while it edits an entity: everything of a new one is a
  change.
- `ngx-entity-table` asks for the first page with the `filters` it is bound to, instead of without them and again
  once the delay of a typed filter passed. Nor does it ask for the page again when what it asks for is the same, like
  after new filters that are the same, which its host computed again, or after its columns were computed again once
  the options of a cell loaded, as the tasks of a dashboard did.
- `ngx-entity-table` doesn't load its page again when the user closes the dialog of an entity they may delete
  without a change.
- `ngx-entity-table` keeps the last page when the next one couldn't be loaded, and hands the error to the
  `ErrorHandler`. It threw while it rendered instead, as it read the value of the page that failed. Without a page
  before, it says that it couldn't be loaded instead of that there are no entities.
- `provideEntityDialogConfig` in a component or route changes the dialogs there: it brings an `EntityDialogService` of
  its own, which the tables there use as well. The one of the root, which every table used, only knew the config of
  the root. The form of the dialogs is the new entry `@service-soft/ngx-entity/dialog-form`, which the service loads
  when it first opens one, so providing a config doesn't load the editor.
- An error saving in the editor that has no problems of fields, like a `409`, goes to the `ErrorHandler`. It was thrown
  from the submit, which reached the `ErrorHandler` only in an app that listens for unhandled rejections.
- A field the user filled and emptied again, like an optional object, no longer counts as changed against the null the
  server has for it: `EntityUtilities.isEqual` takes null and undefined as the same.
- `update` of the service sends a value the user cleared as null instead of leaving it out of the json, so the server
  removes it instead of keeping it.
- A dropdown of an optional object can be emptied again once it has a value, which made the fields of the object
  required and took the empty option away before. A field gets `clearable` for this, from `ngx-entity-field` and
  `BaseEntityFieldDirective`; a field of your own without that input keeps working.
- An object with `omitForCreate` no longer starts with the defaults of its class, which a new entity sent to the server
  although its form never showed them. A `default` of the property itself still counts.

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
