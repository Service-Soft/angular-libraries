# Changelog

## 1.0.0

The first release.

### Features
- `change` of a property is a `CallbackReference` to a callback that may return a promise of the values it changes. It gets the
  values with the change and those before it.
- `locked` of every property, whether the value of an entity that exists isn't the one it has, like personal data the
  user may not read: the form that edits it shows the field read-only, finds no problem of a rule at it and never sends
  it, while the one that creates an entity lets the user fill it in. A boolean or a `CallbackReference` to the callback
  `locked` of `PropertyCallbacks`.
- A condition, an `EntityConditionCallback`, gets whether the form creates the entity or edits it, an `EntityFormMode`,
  as an optional third argument.
- `displayStyle` of the objects of an array, `ObjectArrayDisplayStyle`: `'table'`, with a dialog per object, or
  `'rows'`, each object a row of its fields, and `divided`, whether a line separates the rows.
- `description` of a `StringOption`, which shows below its label in the list.
- `minItems` and `maxItems` of an array, each a number or a `CallbackReference` to the callback of `PropertyCallbacks`
  that resolves it from the entity, like one rule per bank account, and `summary`, a `CallbackReference` to the callback
  of `PropertyCallbacks` that answers the `ArraySummaryItem`s shown below its items, like a total.
- A callback that takes the entity gets the object the property is on as an optional second argument, like the entry
  of a line of its array.
- `rows` of a string, how many lines its field of several lines shows at least.
- `searchable` of the strings and numbers of an array, whether the multi select they are is searched by typing.
- `searchOptions` of a string, a `CallbackReference` to the callback of `PropertyCallbacks` that searches its options
  with what the user typed, like on the server.
- `min`, `max` and `step` of a number are a number or a `CallbackReference` to the callback of `PropertyCallbacks` that
  resolves them from the entity, like what is still open of a payment, or the minor unit of its currency.
- `addLabel`, `addTitle` and `editTitle` of the items of an array are a text or a `CallbackReference` to the callback
  of `ArrayItemCallbacks` that resolves it, like a translated text.
- `allowedFileTypes` of a file, the types of files it takes like the native `accept`: mime types, groups like
  `'image/*'` and extensions like `'.pfx'`. zibri sends the `allowedMimeTypes` of its file properties as them.
- The `options` of the strings of an array, and what their `loadOptions` loads, are strings or `StringOption`s, like
  those of a string.
- The `component` of a `CustomPropertyDefinition` is the name of a component the app reading the definition provides, like `'journal-entry'`, as a component can't be sent.
- `EntityDefinition` and a `PropertyDefinition` for each kind of property of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity), as they are sent, with their callbacks as a `CallbackReference`.
- `OneOfPropertyDefinition`, a value that is one of several named shapes, and the callbacks `shape`, `shapeDisplayName` and `shapes` of `PropertyCallbacks`, typed by the value of each shape of zibri's `{ shape, value }`, which `EntityCallbackSet.getShape` gets.
- `OneOfArrayItemDefinition`, the items of an array that are each one of several named shapes, with the callbacks of their shapes in `items.shapes` of `PropertyCallbacks`, which `EntityCallbackSet.getItemShape` gets.
- `CallbackReferenceUtilities`, which names the callbacks of definitions alike wherever they are made.
- Rules of an entity as a whole, `withRule` of `EntityCallbackSet`, which return `EntityRuleProblem`s with a code and the values of their message. `translate` of the `UntranslatedEntityCallbackSet` it makes gives each code its message, typed by the codes and values the rule returns, so the api and the frontend each translate them. `EntityDefinition.validate` references them, and `EntityCallbackSet.findEntityCallback` finds one, translated.
- `EntityCallbacksUtilities.define`, which defines the callbacks of an entity once, for the api and the frontend.
- A `description` callback gets the values of the form, so a hint follows them, like the address of the kind of server chosen.
- `placeholder` of a string or a number, a text or a callback of the values of the form: what an empty field says, like what an optional select means.
- The entry point `internal`, with the shapes of the definitions in a live and a serialized mode, for the libraries that turn their metadata into definitions and back.
