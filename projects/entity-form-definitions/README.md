# Entity form definitions

Definitions of entities and their fields that can be sent as JSON, like from an api to a frontend, which builds its inputs, forms and tables from them.

`@service-soft/entity-form-definitions` is plain TypeScript, without Angular or any other framework, and has a version of its own.

# Table of Contents
- [Entity form definitions](#entity-form-definitions)
- [Table of Contents](#table-of-contents)
- [Installation](#installation)
- [Entry points](#entry-points)
- [Definitions](#definitions)
- [Callbacks](#callbacks)

# Installation
```bash
npm i @service-soft/entity-form-definitions
```

# Entry points
- `@service-soft/entity-form-definitions`: the definitions as they are sent.
- `@service-soft/entity-form-definitions/internal`: the shapes the definitions are made of, in two modes: live, with their callbacks as functions and their classes as classes, and serialized, which are the definitions. They are for the libraries that turn their own metadata into definitions and back, like [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity). An application uses the definitions of the main entry point.

# Definitions
An `EntityDefinition` is the name of an entity, its properties and the rules of the entity as a whole (see [callbacks](#callbacks)), each property with its key and its `PropertyDefinition`, by its `type`: `string`, `number`, `boolean`, `date`, `dateRange`, `file`, `object`, `array`, `oneOf`, `manyToOne`, `belongsToOne`, `oneToMany`, `manyToMany` or `custom`. A `oneOf` holds the definition of each of its shapes by name, a `PropertyDefinition` of a string, number, boolean, date, date range, object or array, and so do the items of an array of them, `OneOfArrayItemDefinition`. Every value is set, as a library describes a property once it applied its defaults, so whoever reads a definition needs no defaults of its own. JSON leaves out a value that is undefined. A `custom` property names the component of its field, like `component: 'journal-entry'`, which the app reading the definition provides, as a component can't be sent: ngx-entity takes it from `components` of `provideEntityDefinitions`.

What JSON can't hold is sent like this:

| Value | In a definition |
|---|---|
| A callback, like a `required` that depends on the entity | A `CallbackReference`, like `{ callback: 'Task.dueDate.required' }` |
| A date, like the `after` of a date | Its ISO string |
| A regular expression | Its pattern as a string, or `{ source, flags }` |
| The class of a nested object | The `EntityDefinition` of its properties, inline |
| The class of the other entity of a relation | Its name, like `'Team'` |
| The service of a relation | Nothing: the library that reads it finds it by the name of the entity |

# Callbacks
A callback can't be sent, so a definition names it, and the library that reads it finds the callback registered under that name: `<entity>.<property>.<field>`, like `Task.dueDate.required`. A nested object is an entity of its own, so the `required` of the price of a position is `Position.price.required`. The callbacks of the items of an array, of the shapes of a oneOf and of the columns of a relation have a path as their field, like `Task.tags.items.loadOptions`, `Customer.contact.shapes.phone.validate` or `Customer.contacts.items.shapes.phone.validate`.

Define the callbacks of an entity once, in code the api and the frontend share, and give the set to both:

```ts
export const TASK_CALLBACKS: EntityCallbackSet = EntityCallbacksUtilities.define<Task>('Task', {
    dueDate: { required: task => task.done === true }
});
```

The types of `EntityCallbacks` say which callback each field takes, by the type of the property. A callback that takes the entity gets the object the property is on as an optional second argument, which for a property of an item of an array is the entity the array is on, like `readonly: (line, entry) => entry?.posted === true`. A condition, like `required` or `readonly`, an `EntityConditionCallback`, gets whether the form creates the entity or edits it as the third, an `EntityFormMode`, which a form leaves out where it doesn't know. `get` gets a callback of the set by its property and field, to give it to a decorator as well, `getShape` one of a shape of a oneOf, like `CUSTOMER_CALLBACKS.getShape('contact', 'phone', 'validate')`, and `getItemShape` one of a shape of the oneOf items of an array, like `CUSTOMER_CALLBACKS.getItemShape('contacts', 'phone', 'validate')`. `CallbackReferenceUtilities.createReference` makes a name, and `CallbackReferenceUtilities.isReference` tells a reference from the values a definition holds otherwise.

A rule of the entity as a whole, which its properties can't say on their own, follows its properties with `withRule` of the set. It gets an entity whose properties are all valid and returns its `EntityRuleProblem`s, each with a `code`, the `values` its message needs, and the `property` it is with, or none for the entity as a whole. It has no texts, as the api and the frontend each have translations the other doesn't: `translate` gives each code its message, a function of the values of its problem, in the code of the app:

```ts
// shared by the api and the frontend
export const JOURNAL_ENTRY_RULES = EntityCallbacksUtilities
    .define<JournalEntry>('JournalEntry', {})
    .withRule(entry => {
        const difference: number = sum(entry.debits) - sum(entry.credits);
        return difference === 0 ? [] : [{ code: 'unbalanced', values: { difference } }];
    });

// the frontend
const JOURNAL_ENTRY_CALLBACKS: EntityCallbackSet = JOURNAL_ENTRY_RULES.translate({
    unbalanced: ({ difference }) => $localize`Debits and credits differ by ${difference}:difference:.`
});
```

The codes and values are inferred from the rule as literal types, so the messages are typed by them: a code left out or misspelled, or a value its problems don't have, doesn't compile, and neither does a rule whose codes are just `string`. They are inferred from the arrays the rule returns: an array spread into one loses them, so it needs `as const`, like `[...entry.debit < 0 ? [{ property: 'debit', code: 'negative' }] as const : []]`, and the rule doesn't compile without it. A set whose rule isn't translated yet, an `UntranslatedEntityCallbackSet`, is no `EntityCallbackSet`, so it can't be given where one is taken. The type of the messages is the second type argument of the set, like the `TranslatedString` of zibri, which takes no set translated with plain strings. A message that needs to format a value, like an amount of money, does it itself.

Its name is `<entity>.validate`, like `JournalEntry.validate`, which `CallbackReferenceUtilities.createEntityReference` makes, and the `validate` of an `EntityDefinition` lists the references of its rules. `findEntityCallback('validate')` finds it in the set, translated: its `EntityProblem`s have the `message` of their code.
