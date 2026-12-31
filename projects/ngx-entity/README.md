# ngx-entity
Describes the entities of your app once, with decorators like the ones of [zibri](https://www.npmjs.com/package/zibri), and builds the forms of them from that: the fields with their labels and rules, laid out on a grid of 12 columns, in rows and tabs. A service reads and writes them at the routes of a `CrudController` of zibri, with pages, filters and orders typed by the same configs the controller takes.

It is built on [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui) and styled with Tailwind CSS. It ships no css of its own, and each kind of field is its own chunk, which a page only loads once it shows a property of that kind.

A table shows the entities a page at a time from the server, with the columns, orders and filters the service allows, and creates, edits and deletes them, in dialogs or on pages of their own, which ask before changes are lost.

# Table of Contents
- [ngx-entity](#ngx-entity)
- [Table of Contents](#table-of-contents)
- [Requirements](#requirements)
- [Setup](#setup)
- [Describing an entity](#describing-an-entity)
  - [Every property](#every-property)
  - [Strings](#strings)
  - [Numbers](#numbers)
  - [Booleans](#booleans)
  - [Dates](#dates)
  - [Files](#files)
  - [Objects](#objects)
  - [Arrays](#arrays)
  - [One of several shapes](#one-of-several-shapes)
  - [Relations](#relations)
  - [Entities an api defines](#entities-an-api-defines)
- [Reading and writing entities](#reading-and-writing-entities)
  - [Working offline](#working-offline)
- [The table of an entity](#the-table-of-an-entity)
- [The form of an entity](#the-form-of-an-entity)
- [Pages of an entity](#pages-of-an-entity)
- [Leaving unsaved changes](#leaving-unsaved-changes)
- [Fields of your own](#fields-of-your-own)
- [Configuration](#configuration)
  - [Translating](#translating)
- [Moving from ngx-material-entity](#moving-from-ngx-material-entity)
- [License](#license)

# Requirements
Angular 22 with `@angular/localize`, which [translates the texts](#translating), and Tailwind CSS 4. The models shared with zibri, like `PaginationResult`, `FilterConfig` and `ValidationProblem`, come from [zibri-contract](https://www.npmjs.com/package/zibri-contract).

```sh
npm install @service-soft/ngx-entity @service-soft/ui @service-soft/ngx-error-handling zibri-contract @angular/aria
ng add @angular/localize
```

`@angular/aria` is the select, the multi select, the autocomplete and the chips of `@service-soft/ui`. Every kind of field is its own chunk, which a page only loads once it shows a property of that kind, but the build resolves all of them, so it needs `@angular/aria` even when your entities have none of those fields.

Strings of an array as [fields of several lines](#arrays) are dragged with `@angular/cdk`. Like `@angular/aria`, the build needs it even when your entities have none of those fields; only a page that shows one loads it.

The decorators need `"experimentalDecorators": true` in your `tsconfig.json`, like zibri. To [work offline](#working-offline), install `@service-soft/ngx-pwa` as well.

# Setup
Your Tailwind generates the css. Add both packages to your global stylesheet:

```css
@import "tailwindcss";
@import "@service-soft/ui";
@import "@service-soft/ngx-entity";
```

The colors, fonts and radii come from the design tokens of `@service-soft/ui`. See its README for how to override them and how dark mode works. The service sends its requests with `HttpClient`, so provide it with `provideHttpClient()`.

# Describing an entity
A class with a decorator on every property the forms show, from `@service-soft/ngx-entity/entity`. The decorators take zibri's option names, so a class reads like its zibri twin, and add what a form needs, like the label:

```ts
export class Task {
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true })
    id!: string;

    @Property.string({ displayName: 'Title', minLength: 3, position: { row: 1, order: 1 } })
    title!: string;

    @Property.string({ displayName: 'Status', enum: TaskStatus, default: TaskStatus.OPEN, position: { row: 1, order: 2 } })
    status!: TaskStatus;

    @Property.boolean({ displayName: 'Done', readonly: task => task.status === TaskStatus.ARCHIVED })
    done!: boolean;

    @Property.date({ displayName: 'Due', required: false, after: () => new Date(), position: { tab: 2, tabName: 'Schedule' } })
    dueAt?: Date;
}
```

The entities themselves don't have to be instances of the class: the class only holds what the decorators say, so the plain json of a server works. A rule that depends on the entity, like `readonly` above, is a function of its values, typed by the class the decorator is in. It gets the values of the form, so any of them may still be missing.

## Every property
| Option | Values | Default |
|---|---|---|
| `displayName` | `string`, or a function that resolves it | required — the label of the field and the header of its column |
| `description` | `string`, or a function of the entity that resolves it | none — a hint below the field, which follows the values of the form, and shows none where it resolves an empty text: `description: connection => connection.kind === 'nextcloud' ? 'Like https://cloud.example.com/remote.php/dav/files/ada/' : 'The address of the folder'` |
| `required` | `boolean` or a function of the entity | `true`, like in zibri. A read only field is never required in a form |
| `display` | `boolean` or a function of the entity | `true` — whether the form shows the field |
| `readonly` | `boolean` or a function of the entity | `false` — whether the field shows its value without letting the user change it |
| `locked` | `boolean` or a function of the entity | `false` — whether the value of an entity that exists isn't the one it has, like personal data the user may not read, which the server answered masked or not at all. The form that edits the entity shows the field read-only and finds no problem of a rule at it, and `update` of `EntityService` never sends it, while the form that creates an entity lets the user fill it in. An object or an array is sent whole once another of its values changed, so lock the property that holds it |
| `omitForCreate` | `boolean` | `false` — whether the form that creates an entity leaves the field out, like an id the server sets |
| `omitForUpdate` | `boolean` | `false` — whether the form that edits an entity leaves the field out |
| `defaultWidths` | `[lg, md, sm]`, each `1` to `12` | `[6, 6, 12]` — the columns the field takes on large, medium and small screens |
| `position` | `{ tab?, tabName?, row?, order? }`, `tab` a number or `'last'` | none — see [the form](#the-form-of-an-entity) |
| `default` | a value, or a function that creates it | none — the value a new entity starts with. `EntityUtilities.resolveDefaults(Task, injector)` runs a function in the injection context of the injector, as the editor does |
| `change` | a function of the values | none — the values the form changes as well once the user changed this property, or a value inside it like the one of a row, which it merges in, like a total: `change: order => ({ total: (order.price ?? 0) * (order.quantity ?? 0) })`. It gets the values with the change and, as its second argument, those before it, like to fill in the country only once the VAT ID in an address names another. Or a promise of them, like what the server reads from a file the user chose, merged into the values the form has once it resolves, unless the property changed again meanwhile; an error it rejects with goes to the `ErrorHandler` |

A function of a property, like a `displayName`, `description`, `default`, `display`, `required`, `readonly`, `min`, `options` or `change`, runs in the injection context of the form or table that shows the property, so a library takes the texts and values your app configures, and a condition asks what the app knows beside the values: `displayName: () => inject(BANK_CONFIG).labels.iban`, `default: () => inject(BANK_CONFIG).defaultCurrency`, `required: () => inject(SettingsService).strictReferences()`. Only the `shape` of a [oneOf](#one-of-several-shapes) and the `isEqual` of a [custom property](#fields-of-your-own) are plain functions of the values, as the services convert what the server answers with them. `EntityUtilities.resolveText(text, injector)` resolves such a text for your own code, `EntityUtilities.resolveDescription(description, values, injector)` a description and `EntityUtilities.resolveCondition(condition, values, injector)` a condition. The form gives a condition, like `display`, `required` or `readonly`, whether it creates the entity or edits it as its third argument, which a view without a form leaves out: `readonly: (task, _, mode) => mode === 'update'`.

So the context of a form, what it needs to know beside its values, is a service or token the view that opens it provides. The functions of the properties inject it, and the dialogs of the view get it through their `injector`, like the opening balance that only the first fiscal year of the books asks for:

```ts
class Booking {
    @Property.string({ display: () => inject(BooksContext).isFirst(), required: () => inject(BooksContext).isFirst() })
    openingBalance?: string;

    @Property.string({ default: () => inject(BooksContext).currency() })
    currency!: string;
}

@Component({ providers: [BooksContext] })
class FiscalYearsComponent {
    private readonly injector: Injector = inject(Injector);

    private readonly dialogs: EntityDialogService = inject(EntityDialogService);

    private readonly bookingService: BookingService = inject(BookingService);

    async add(): Promise<void> {
        await this.dialogs.create(this.bookingService, { injector: this.injector });
    }
}
```

A form of your own, `ngx-entity-form` or `ngx-entity-editor` in a template, already injects from the component around it.

## Strings
`@Property.string` takes `minLength`, `maxLength`, `regex` (a `RegExp` or its source, matching the whole value), `validate`, a rule of your own that gets a text that isn't empty and the values of the form and returns the error or undefined, like `validate: iban => BankIbanUtilities.isValid(iban) ? undefined : 'Not a valid IBAN'`, which runs in the injection context of the field, `format` (`'uuid'`, `'email'` or `'phone'`, which sets the type of the input), `password` and `enum`, which makes the field a select of the values of the enum. `displayStyle: 'textarea'` gives a field of several lines instead of one, `rows` how many it shows at least, like `rows: 6` for a description that is usually long, else the `textareaRows` of `provideInputConfig` of ui. `displayStyle: 'autocomplete'` with `options`, a list of strings or a function of the entity that returns one, suggests the options that contain the text; any text is the value, with the rules of the string, unless `restrictToOptions: true` makes only an option one, which makes the field a select the user searches by typing. Options from the server are `loadOptions: async task => await inject(TagService).resolveNames()` in place of `options`: the field loads them once when it shows, with the values the form has then, not again while the user types, and an error goes to the `ErrorHandler`. A signal the function reads before it awaits anything loads them again when it changes, like the tasks of a board a service of the app holds: `loadOptions: async () => inject(BoardService).tasks().map(task => ({ label: task.title, value: task.id }))`. `loadOptionsDependsOn: ['kind']`, typed by the class, loads them again whenever one of these values changes, like the connections of the kind of server the user chose; a select or multi select empties what the new options don't offer. It works the same for numbers, objects and the strings of an array. The function runs in the injection context of the field. For more options than the server answers at once, like the invoices of years, `searchOptions: async (search, payment) => await inject(InvoiceService).find(search)` searches them in place of `options` and `loadOptions`, which it can't be combined with: with what the user types, a moment after they stopped, and with an empty text when the field shows and again when one of `loadOptionsDependsOn` changes, which also empties the value. The field is a select the user searches by typing, and only an option it found can be the value. It shows the label of the chosen option while later searches find others; a value the form starts with shows its label once a search finds it. `loadOptions` still searches the options it loaded in the browser. `displayStyle: 'dropdown'` makes the field a select of the options instead, which it needs options, `loadOptions`, `searchOptions` or an enum for. An option is a string, or `{ label, value }` for a text shown by a label of its own, like the id of a connection by its name: `loadOptions: async () => (await inject(ConnectionService).findAll()).map(connection => ({ label: connection.name, value: connection.id }))`. A table shows the label of a fixed option, and the value of a loaded one, as it can't wait for them. `autocomplete` tells the browser what a field of one line holds, so it fills it in, like `'name'`, `'email'` or `'tel'` of a contact form. `placeholder`, a text or a function of the values of the form that resolves it in the injection context of the field, like a `description`, is what the field says while it is empty, like what an optional select means while nothing is chosen, `placeholder: () => 'As the calendar of the project says'`, or the value an empty text takes from elsewhere: ``placeholder: calendar => `Above: ${calendar.inheritedHolidays}` ``.

A member of an `enum` shows its value, unless `enumLabels` gives it a label, by its value. With `displayStyle: 'segmented'` the members are one row of segments instead of a select, for two to five short ones, and with `displayStyle: 'cards'` they are cards; both are the `ui-input-cards` of `@service-soft/ui/input-cards` with that `appearance`, and need an `enum`:

```ts
@Property.string({
    displayName: $localize`What is it about?`,
    enum: ContactTopic,
    enumLabels: {
        [ContactTopic.SOFTWARE]: $localize`Software`,
        [ContactTopic.TAKEOVER]: $localize`Takeover`,
        [ContactTopic.WEBSITE]: $localize`Website`,
        [ContactTopic.OTHER]: $localize`Something else`
    },
    displayStyle: 'segmented'
})
topic!: ContactTopic;
```

The labels show wherever the members do: in the select, the segments or cards, the multi select of an array, and the cells and filters of a table.

`password: true`, like zibri's password strings, makes it the field of a new password: hidden, with how hard it is to guess (`passwordStrength: false` turns that off) and a second input that has to repeat it (`confirmation: false` turns that off, `confirmationDisplayName` names it). Only the password is sent. The service leaves it out of what the server answers, which would be its hash, so the form of an existing entity starts empty, isn't required there, and keeps the stored password while it stays empty. The texts are `provideEntityPasswordFieldConfig({ confirmationLabel, mismatchMessage })` of `@service-soft/ngx-entity/field-password`; the ones of the strength are `passwordStrengthLabels` of `provideInputConfig`.

## Numbers
`@Property.number` takes `min` and `max`, each a number or a function of the entity, like `max: payment => payment.open` for what is still open of a payment, `step`, the steps of its input, a number or a function of the entity and the object it is on like `step: (line, entry) => 0.01` for the cents of the currency of an entry, which takes any decimal without one and whole numbers for an integer, `format` (`'number'`, or `'integer'` for whole numbers) and `enum`, which makes the field a select that shows the names of the members, or the labels `enumLabels` gives them by their values, like `{ [Priority.HIGH]: 'High' }`. `displayStyle: 'segmented'` or `'cards'` shows them as segments or cards, like [a string](#strings). Numbers that are no enum are a select with `options: [{ label: 'Monthly', value: 1 }, { label: 'Yearly', value: 12 }]`, or a function of the entity that returns them, which a table shows by their labels too, or with `loadOptions`, which loads them once when the field shows, like for [strings](#strings); a table shows those as numbers, as it can't wait for them. `displayStyle: 'slider'` shows a slider between `min` and `max`, which it needs both of as numbers, as its ends stay where they are; without a `default` it starts at `min`, since it always shows a value. It moves in `step`, which it needs as a number, by default whole numbers for an integer and a hundredth of the range for any other, and `formatValue`, like ``value => `${value} %` ``, makes the text of the number next to it, which screen readers read as well. `placeholder` works like for [strings](#strings).

## Booleans
`@Property.boolean` is `false` by default, as an unchecked checkbox is. `required` only says that the property is sent, which it always is; `mustBeChecked`, a boolean or a function of the entity, makes the user check it, like accepting the terms. `displayStyle` is `'checkbox'` or `'switch'`, by default what the inputs of ui use, or `'dropdown'`, a select of two answers, named by `trueLabel` and `falseLabel`, or by `provideEntityBooleanFieldConfig({ trueLabel, falseLabel })` of `@service-soft/ngx-entity/field-boolean`, `'Yes'` and `'No'` by default; a table shows them too. A checkbox or switch next to inputs in the row of a form lines up with their boxes.

## Dates
`@Property.date` takes `after` and `before`, the earliest and latest date, each a date or a function of the entity, like an end after the start: `after: event => event.startsAt`. `displayStyle: 'datetime'` asks for a time as well as the day, which `times`, like `['09:00', '14:30']`, or `minTime` and `maxTime`, like `'08:00'` and `'18:00'`, restrict. `filter: (day, entity) => day.getDay() !== 0` says which days can be chosen: the calendar doesn't offer the others, and a typed one shows an error. The json of a server has no dates, so the service turns the strings of date properties into dates.

`@Property.dateRange` is a `DateRange`, `{ start, end }`, which on the server is an object with these two dates. The field has an input for each, the end not before the start, and takes `after`, `before`, `filter` and `displayStyle` like a date. `startBefore` is the latest start and `endAfter` the earliest end, each a date or a function of the entity. It needs both dates or neither, also when it isn't required. The labels of its inputs are `startLabel` and `endLabel` of the property, else `provideEntityDateRangeFieldConfig({ startLabel, endLabel })` of `@service-soft/ngx-entity/field-date-range`.

## Files
`@Property.file({ displayName: 'Receipt', allowedFileTypes: ['application/pdf', 'image/*'], maxSize: '10mb' })`, like zibri's with a `store`, is a file the server keeps in a file store. It answers a `FileReference` for it, `{ name, mimeType, size, url }`, and the value is that, or the `File` the user chose, so declare it as `EntityFile | null`. `allowedFileTypes` is always given, `'all'` for any type. It takes what the native `accept` takes: mime types, groups like `'image/*'` and extensions like `'.pfx'`, for a type browsers report differently. The field lists the file, with a preview of an image from its `url`, and checks the type and the size of a chosen one; the user removes it with its own button, which makes it `null`. The table shows its name, and doesn't order by it.

An entity with a file property is written in multipart bodies, which is how zibri's `CrudController` takes it: each value is a field, an object or array as its json and a date as its ISO string, a chosen file is a file part and a removed one an empty field. An update leaves out an unchanged file, which keeps it. A multipart body has no `null` for a text, number, date or boolean, zibri reads the empty text instead, so clearing such an optional value of an entity with a file is refused by a number, date or boolean property. One property holds one file: arrays of files aren't supported yet.

The preview of an image loads its `url` with an `<img>`, which sends cookies but no `Authorization` header, so it only shows when the download route of the server accepts the cookies of the app.

## Objects
`@Property.object({ displayName: 'Address', cls: () => Address })`, like zibri's, is an object whose class has decorated properties of its own. The form shows their fields in a group with its label, laid out by their positions like the ones of the entity, and as wide as the form by default. Their conditions get the object, not the entity, and the problems of the server show at them by their path, like `address.city`. A new entity starts with the defaults of the class, unless `omitForCreate` leaves the object out. An object with `required: false` starts empty instead: its fields are only required once one of them has a value, and while all are empty it is left out, so it is sent as missing. `omit: ['country']` leaves properties of the class out of the group. A table shows the texts of its values, and doesn't order by it: zibri orders by the properties inside an object.

`displayStyle: 'dropdown'` with `options: [{ label: 'Head office', value: headOffice }]`, or a function of the entity that returns them, is a select of fixed objects instead; `loadOptions`, like for [strings](#strings), loads them instead, once when the field shows. A table can only name an object by the label of an option it has, so with `loadOptions` it shows the texts of the values of the object. An object equal to an option, like the copy the server answers, shows as that option, in the form and in the table.

## Arrays
`@Property.array({ displayName: 'Tags', items: { type: 'string' } })`, like zibri's, shows by what its items are:
- `type: 'string'` or `'number'`: chips. Typed in and taken with Enter, with the rules of the items (`minLength`, `maxLength`, `regex`; `min`, `max`, `format`), whose error shows at the input while a typed text breaks them. `options` are strings the input suggests, or `loadOptions` loads them once like for [strings](#strings), each a string or `{ label, value }` for one shown by a label of its own, like a role by its name. With `restrictToOptions: true` they are the only ones, and with an `enum` its members are, named by `enumLabels` like [a string](#strings): then the field is a multi select instead, a dropdown whose options a click chooses and unchooses, in the order of the options. `searchable: true` of the items lets the user search them by typing, for many of them, like the users of a project.
- `type: 'string'` with `displayStyle: 'textarea'`: a field of several lines for each item, like the paragraphs of a text, below the label of the array and named for screen readers with its position, like "Paragraphs 2", with a button that removes it, and below them a button that adds one and focuses it. An item is dragged into another place by its handle, whose menu moves it up or down, as alt with the arrow keys up and down does, and the focus follows it. An item can't be empty, and keeps the rules `minLength`, `maxLength` and `regex`; a required array always shows one field, which can't be removed. A problem the server found with the array shows below the fields, and read-only without an item it says `emptyLabel`, like a table. Typed in, it takes no `enum`, `options`, `loadOptions` or `restrictToOptions`, which the decorator refuses. It needs `@angular/cdk`.
- `type: 'date'` or `'dateRange'`: a table, each item with a button that removes it, and below it the inputs and the button that add one, between `after` and `before`, on the days `filter` allows; `displayStyle: 'datetime'` asks for times as well. A `DateRange` is `{ start, end }`, which on the server is an object with these two dates.
- `type: 'object'` with `cls: () => Position`: a table of the objects, each with buttons that edit and remove it, and a button that adds one. Adding and editing happen in a dialog with the fields of the class, which starts with its defaults. `columns` names the properties the table shows, else it shows every one the form displays. `addLabel`, `addTitle` and `editTitle` name its button and the headings of its dialog, instead of the ones of the config, each a text or a function that resolves it in the injection context of the field, like `addLabel: () => inject(LABELS).addLine`. `displayStyle: 'rows'` shows each object as a row of its fields in the form instead, like the lines of a journal entry, each with a button that removes it, and below them the button that adds one, which focuses the first field of the new row. A new entity starts with as many rows as the array needs, each with the defaults of the class. The fields of a row keep the rules of the class, and a rule of the class as a whole shows at its row; a problem the server found at `lines.1.account` shows at that field. Its `description` is an info button beside its label, like the hint of an input, or the text below the rows with `hintDisplay: 'text'` of the inputs. `divided: true` draws a line between the rows, for objects whose fields span several lines, which are hard to tell apart without; on small screens, where the fields of a row stack, there is one either way. The array is typed `RowsArrayPropertyMetadata` then.
- `type: 'oneOf'` with `shapes: { email: { type: 'string', format: 'email' }, phone: { type: 'string' } }`: items that are zibri's `{ shape, value }`, each shape what [a shape of a oneOf](#one-of-several-shapes) takes, in a table like the one of objects, with a column of the shape and one of the value, `shapeLabel` and `valueLabel` of the config. Its dialog asks for the shape in a select, labelled `shapeDisplayName` or else `shapeLabel`, with the labels of `shapeLabels`, before the field of the value, named by the `displayName` of its shape, else its label, else the label of the array. A changed shape starts with its default, or with what the dialog had for it before. The callbacks of a shape get the item, and `addLabel`, `addTitle` and `editTitle` are as for objects.

A new entity starts with an empty array. That is a value, so an array isn't required by default; `required: true` makes it need an item, whose error shows at the input or the button that adds one, and the form focuses it. An item is only in an array once, compared by its value: a date can't be added again, and an object that is in it twice shows an error until one goes. `allowDuplicates: true` lets dates and objects be in it more than once; chips always hold each value once, like `ui-input-chips`, and say so when one is typed again. zibri has no such rule, so it is the form's. `minItems` and `maxItems`, like zibri's, bound how many items an array holds: no item can be removed below the fewest, none added beyond the most, and the field shows an error while it holds fewer or more, like one the server sent. Either may be a function of the entity that runs in the injection context of the field, like `maxItems: () => inject(BankService).accounts().length`, which `EntityUtilities.resolveNumberBound` resolves. `required: true` counts as `minItems: 1`. `summary`, a function of the entity that returns `{ label, value }` pairs, shows them as a list below the items, like the totals of the lines of an entry: `summary: entry => [{ label: 'Total debit', value: formatTotal(entry.lines) }]`. It runs in the injection context of the field. A function of a property of an item, like its `readonly`, `required`, `display`, `description` or `options`, gets the item, and the object the array is on as its second argument: `readonly: (line, entry) => entry?.posted === true`. A table shows an array as the texts of its items. The texts of the tables and the fields of several lines are `provideEntityArrayFieldConfig({ addLabel, editLabel, removeLabel, dateLabel, startLabel, endLabel, addTitle, editTitle, saveLabel, cancelLabel, yesLabel, noLabel, duplicateError, itemLabel, moveLabel, moveHint, moveUpLabel, moveDownLabel, emptyLabel, shapeLabel, valueLabel, minItemsError, maxItemsError })` of `@service-soft/ngx-entity/field-base`.

## One of several shapes
`@Property.oneOf({ displayName: 'Settings', shapes: { s3: { type: 'object', cls: () => S3Settings }, note: { type: 'string', displayStyle: 'textarea' } } })` is a value that is one of several named shapes, each what a property of its kind takes: a string, number, boolean, date, date range, object or array. A shape takes the label, the description, `required`, `readonly` and the widths of the property, unless it sets them itself, and keeps the defaults of its kind otherwise, like an inline object that is as wide as the form. There are two ways to say which shape a value is:
- `shape: transport => transport.kind`: the entity says it, and the value is that shape as it is. The form shows the field of the shape in the place of the property, and nothing while the entity names no shape. A new entity without a `default` of the property starts with the default of the shape its other defaults pick.
- Without `shape`, the value is zibri's `OneOf`, `{ shape: 'email', value: 'jane@example.com' }`. The form shows a select of the shape, labelled `shapeDisplayName` or else the `displayName` of the property, whose options are the names of the shapes, or their labels in `shapeLabels: { sftp: 'SFTP' }`. The field of the value follows it, at the path `contact.value`, named by the `displayName` of its shape or else by its label in `shapeLabels`. Emptying the select leaves the value out.

When the shape changes, the value starts with the default of the new shape, or with the value it had while the form showed that shape before, so switching back keeps what the user typed. A table shows the text of the value as the shape it is, and doesn't order by it.

## Relations
Relations are declared like in zibri, on a property of their own, with the class of the other entity and the class of its [service](#reading-and-writing-entities), each in a function, so the classes may point to each other:

```ts
class Task {
    @Property.string({ displayName: 'Team', format: 'uuid' })
    teamId!: string;

    @Property.manyToOne({ displayName: 'Team', target: () => Team, joinColumn: 'teamId', service: () => TeamService, label: 'name' })
    team?: Team;
}

class Project {
    @Property.oneToMany({ displayName: 'Tasks', target: () => Task, inverseSide: 'project', service: () => TaskService, columns: ['title', 'team'] })
    tasks?: Task[];
}
```

`@Property.manyToOne` and `@Property.belongsToOne` point to one other entity, whose id the entity keeps in its `joinColumn`. Their field is a searchable select that asks the service of the other entity for the ones whose `label` contains the typed text, so its filter config has to match that property, like with `iLike`; it edits the joinColumn, which gets no field of its own. The other entity the read included, like with zibri's `defaultRelations`, shows right away; otherwise it is loaded by its id. `filter: task => ({ archived: false })` is a filter every search has, in the filter config of the other service, with the values the form has while the user searches. `details: ['email']` shows those properties of the chosen entity read-only below the field. A table shows the `label` of it.

`@Property.oneToMany` holds the many entities that point to this one, through the manyToOne named `inverseSide`. The form of an existing entity shows them in a table that creates, edits and deletes them in dialogs, right away, filtered by the joinColumn of the inverse side, which the filter config of their service has to take with `equals`; a new one starts with the id of this entity in it. The form of a new entity says they can be added once it is saved. It is never required. `columns` names their properties, or gives a column a label and a text of its own, like a summary of an object: `columns: ['startsOn', { key: 'recurrence', label: 'Repeats', value: invoice => summarize(invoice.recurrence) }]`. `canCreate`, `canUpdate` and `canDelete`, all `true` by default, say what its table may do: `canCreate` always or as a function, the last two for all of them or as a function of each, which run in the injection context of the field, like `invoice => invoice.issuedAt == undefined && inject(AuthService).hasPermission('invoices.write')`, for a user who may read the entity but not the others; in a read-only form it does none of them. `actions` makes the [actions](#the-table-of-an-entity) of the dialog that edits one, in the injection context of the field as well, as a decorator runs before there is one: `actions: () => [{ label: 'Send', run: invoice => inject(InvoiceService).send(invoice) }]`. A read-only form shows none. Once its table changed one, the dialog of this entity closes with it loaded again, also when the user cancels, so a table of these entities shows what it says about the others, like their number.

`@Property.manyToMany({ displayName: 'Tags', target: () => Tag, inverseSide: 'articles', service: () => TagService, label: 'name' })` holds the entities related to this one through a join table. Its field is a searchable multi select that asks the service of the other entities for the ones whose `label` contains the typed text, like the field of a manyToOne. A table shows their labels. It starts empty and isn't required by default.

zibri takes no relation in a request body, only joinColumns, so the service never sends a relation to one entity or a oneToMany. A manyToMany is sent as the list of the ids of the chosen entities, `tags: [{ id: 't1' }, { id: 't2' }]`, which replaces the rows of the join table, as zibri's repository writes it. The validation of zibri refuses a relation in a body, so the create and update data classes of your `CrudController` declare it as an array of objects with an `id` instead:

```ts
class TagId {
    @Property.string({ format: 'uuid' })
    id!: string;
}

class ArticleCreateData {
    // …
    @Property.array({ items: { type: 'object', cls: () => TagId }, required: false })
    tags?: TagId[];
}
```

The field of a oneToMany is the one field you have to give, in the app config, as its table opens dialogs with forms, which load the fields, and a library can't import itself in a circle:

```ts
provideEntityFields({ hasMany: async () => (await import('@service-soft/ngx-entity/field-has-many')).EntityHasManyFieldComponent })
```

`EntityUtilities` reads what the decorators say: `resolveProperties(Task)`, `resolveDefaults(Task, injector)` for the values of a new entity, `resolveChanges(Task, original, current)` for the values that changed, and `resolveFromJson(Task, json)`.

## Entities an api defines
An api may send the properties of an entity instead, as an `EntityDefinition` of [@service-soft/entity-form-definitions](https://www.npmjs.com/package/@service-soft/entity-form-definitions), like fields that depend on the settings of a tenant. `EntityDefinitionUtilities.resolveEntityClass` turns it into a class, which the forms and tables take like any other:

```ts
const entity: EntityClass<object> = EntityDefinitionUtilities.resolveEntityClass(definition, inject(ENTITY_DEFINITIONS_CONFIG));
```

A callback can't be sent, so the definition names it, like `{ callback: 'Task.dueDate.required' }`. Define the callbacks of an entity once, in code the app shares with the api, and give them to both:

```ts
export const TASK_CALLBACKS: EntityCallbackSet = EntityCallbacksUtilities.define<Task>('Task', {
    dueDate: { required: task => task.done === true }
});
```

The app gives them, the class and service of every entity a relation of a definition names, and the component of every [field of your own](#fields-of-your-own) a custom property of a definition names, with `provideEntityDefinitions`. A class can't be found by its name, which the build of an app shortens, and a component can't be sent:

```ts
provideEntityDefinitions({
    callbacks: [TASK_CALLBACKS],
    relations: { Team: { target: () => Team, service: () => TeamService } },
    components: { color: async () => (await import('./color-field.component')).ColorFieldComponent }
})
```

Several `provideEntityDefinitions` in the same injector add up, like the one a library offers for its own fields beside the one of the app.


A rule of the entity as a whole, like debits and credits that have to be equal, is the `withRule` of the callbacks of the entity, `EntityCallbacksUtilities.define<JournalEntry>('JournalEntry', {}).withRule(entry => … ? [] : [{ code: 'unbalanced', values: { difference } }])`, which the definition references. zibri checks it as well. Its problems have a code and values instead of a text, so the frontend gives each code its message with `$localize`, typed by the codes and values of the rule: `callbacks: [JOURNAL_ENTRY_RULES.translate({ unbalanced: ({ difference }) => $localize`Debits and credits differ by ${difference}:difference:.` })]`. The `callbacks` take no set whose rule isn't translated. The class `resolveEntityClass` makes keeps it, and `EntityUtilities.validateEntity(entity, value, injector)` returns what its rules find wrong. A form runs them live, once every field is valid, so a rule always gets a complete entity: a problem that names a `property` shows at its field, one of the entity as a whole below the fields, above the buttons that save, as an error that screen readers announce. The form doesn't submit while the rule finds one, and gives the focus to it instead. A class written by hand takes such a rule with `@ValidateCustom(entry => …)` of `@service-soft/ngx-entity/entity`, which the classes extending it keep as well. A form runs the rules in its injection context, so a rule can `inject()` the texts of the app or `LOCALE_ID`; `validateEntity(entity, value, injector)` does so with the injector you give it.
A definition that references a callback or names an entity or a component the app doesn't have fails with an error that says which one.

With an api of [zibri](https://www.npmjs.com/package/zibri), `provideEntityDefinitionCheck` checks at startup that the callbacks and components fit: every callback a definition of the api references is one of the app, every callback of the app is referenced, and every component a custom field names is one of the app. A component of the app that no field names is no mistake, as it is only loaded when one does. It sends their names to the `check` route of the `EntityDefinitionController` of `zibri/plugin/entity-forms`, with the url of that controller:

```ts
provideEntityDefinitionCheck('https://api.example.com/entity-definitions')
```

In dev mode, the app fails to start where they don't fit, naming them. Otherwise, it tells the `ErrorHandler`, and an api in production names them only in its logs. The check knows only the callbacks and components given with `provideEntityDefinitions` in the providers of the app, not those of a route.

# Reading and writing entities
Extend `EntityService` from `@service-soft/ngx-entity/service` once per entity, with the url of its `CrudController` and the filter and order configs the controller takes:

```ts
const taskFilter = { title: 'iLike', status: 'oneOf' } as const satisfies FilterConfig<Task>;
const taskOrder = { title: true, dueAt: true } as const satisfies OrderConfig<Task>;

@Injectable({ providedIn: 'root' })
export class TaskService extends EntityService<Task, typeof taskFilter, typeof taskOrder> {
    readonly entity = Task;
    readonly baseUrl = '/api/tasks';
    override readonly filter = taskFilter;
    override readonly order = taskOrder;
}
```

| Method | Sends | Answers |
|---|---|---|
| `resolvePage({ page, limit, filter, order })` | `GET baseUrl?page&limit&filter&order`, the filter and order as json, left out when empty | a `PaginationResult<Task>`, `{ items, totalAmount }` |
| `resolveById(id)` | `GET baseUrl/:id` | the entity |
| `create(values)` | `POST baseUrl` with the values | the entity the server created |
| `update(original, current)` | `PATCH baseUrl/:id` with only the values that changed | the entity as the server saved it |
| `delete(entity)` | `DELETE baseUrl/:id` | nothing |

The filter and order are typed by the configs, with `FilterValue` and `OrderValue` of zibri-contract, so a request can only ask for what the controller allows. Without an `order`, the list may be ordered like zibri's default; `false` orders nothing. The id of an entity is its `id`; override `findId` for one of another name, which `getId` uses as well, and any method for routes of your own.

The dialog that edits a row shows the entity as the list answered it. For a list that answers less of it than `resolveById`, like without what an action of the dialog depends on, `override readonly loadBeforeEdit = true` loads the entity with `resolveById` before its dialog opens. `opened` of the options of `edit` of the `EntityDialogService` is called once it is open.

Every request but `delete` sends the header `x-personal-data-placeholders: true`, `PERSONAL_DATA_PLACEHOLDERS_HEADER` of zibri-contract, which `headers` of the service holds for the methods you override. zibri then answers, under `personalDataPlaceholders` of each object, where a text holds a pseudonym, a mask or `[redacted]` in place of personal data the user may not read. The entity keeps them, the service never sends them back, and the fields of strings, of several lines and of the items of an array of them show them as the `badges` of `ui-input-string` and `ui-input-textarea`: an edit that cuts into one deletes it as a whole, so a pseudonym is never sent half changed. They move with their text as the user edits it, and with their item as it moves, until an entity the server answered brings its own.

Not every list route is the one of a `CrudController`:
- A route that answers every entity at once, as an array, like the few accounts of a tenant every view needs all of, takes `override readonly paged = false`. `resolvePage` then filters, orders and pages them in the browser, like zibri does on the server, by `equals`, `iLike`, `oneOf`, `includes` and `range` of the filter config; `fuzzy` and a filter of an object inside the entity are refused with an error, as only the server finds those. `EntityListUtilities.resolvePage` does the same for your own code.
- Entities listed below another one, like the recurring tasks of a project at `/api/projects/:projectId/recurring-tasks`, take it as the scope `S`, the fourth type of `EntityService`. Override `resolveCollectionUrl(scope)`, which makes the url `resolvePage`, `create` and `import` send to, the `baseUrl` by default, and give the table its `scope`, like `<ngx-entity-table [service]="recurringTaskService" [scope]="{ projectId: project.id }">`. It loads the page again when the scope changes, and its dialogs create below it. Each entity is still read, changed and deleted at `baseUrl/:id`. The page that creates one takes `scope` from the options of its routes, a function of the params of its route and the routes above it, like `scope: params => ({ projectId: params['projectId'] })`. With [provideOfflineEntities](#working-offline), an entity created offline shows in the list of every scope until it is synced, as the changes made offline are kept by the `baseUrl`.

```ts
@Injectable({ providedIn: 'root' })
export class RecurringTaskService extends EntityService<RecurringTask, FilterConfig<RecurringTask>, OrderConfig<RecurringTask>, { projectId: string }> {
    readonly entity = RecurringTask;
    readonly baseUrl = '/api/recurring-tasks';

    protected override resolveCollectionUrl(scope: { projectId: string } | undefined): string {
        return scope == undefined ? this.baseUrl : `/api/projects/${scope.projectId}/recurring-tasks`;
    }
}
```
- A paged route that takes params of its own, like `?search=…&accountId=…`, overrides `resolveListParams`, which turns the page, its size, the filter and the order into the params of the request:

```ts
protected override resolveListParams(query: EntityPageQuery<Task, typeof taskFilter>): HttpParams {
    return new HttpParams({ fromObject: { page: query.page, limit: query.limit, search: query.filter?.title ?? '' } });
}
```

## Working offline
With [@service-soft/ngx-pwa](https://www.npmjs.com/package/@service-soft/ngx-pwa), every `EntityService` of the app can create, change and delete entities while the user is offline. It is opt-in: install ngx-pwa and add `provideOfflineEntities` of `@service-soft/ngx-entity/offline`, next to the `offlineInterceptor` of ngx-pwa. Without it, nothing of ngx-pwa is loaded and the requests go like any other.

```ts
providers: [
    provideHttpClient(withInterceptors([authInterceptor, offlineCacheInterceptor, offlineInterceptor])),
    provideOfflineConfig({ headers: { 'x-tenant-id': () => inject(AuthService).activeTenantId() }, scope: () => inject(AuthService).authData()?.userId }),
    provideOfflineCache({ urls: ['https://api.example.com/'] }),
    provideOfflineEntities()
]
```

- `create`, `update` and `delete` mark their requests for ngx-pwa, with the `baseUrl` of the service as the type of the entity. While offline, they are kept and answered right away, a new entity with an id like `offline-…`, and the user syncs them later in the sync dialog.
- `resolvePage` applies the changes made offline to its page: changed and deleted entities on every page, created ones on the first, and `totalAmount` counts every created one more and every deleted one less. Only the changes of the current user and tenant count, as `provideOfflineConfig` tells them apart.
- The sync dialog names a change by `getLabel` of the service, the url of the entity by default. Override it to show what the user knows the entity by:

```ts
override getLabel(user: Partial<User>): string {
    return `${user.firstName} ${user.lastName}`;
}
```

It gets the values of a new entity too, so any of them may still be missing. A change with a file is kept as well: ngx-pwa keeps the file in IndexedDB until it is synced, and the entity shows it as a `FileReference` without a `url` until then. Reading offline is the offline cache of ngx-pwa, which answers the GET requests of the table with what was loaded last.

# The table of an entity
`ngx-entity-table` of `@service-soft/ngx-entity/table` shows the entities of a service a page at a time, on the `ui-table` of `@service-soft/ui/table`. Name the columns by the keys of their properties:

```html
<ngx-entity-table label="Tasks" [service]="taskService" [columns]="['title', 'status', 'hours', 'dueAt']" opens (opened)="edit($event)" />
```

The header of a column is the `displayName` of its property, and its text the value formatted by its type: a number and a date in the locale of the app, a boolean as yes or no, an enum by the label of its member, a relation by the label of the other entity, when the read included it (zibri's `defaultRelations`). Give a column as `{ key, label, value, cell, align, filter }` to change any of them, like a cell with a template of its own. A number starts at the end of its cell, unless it is named by a label, the rest at the start; `align: 'end'` puts a number a `value` or `cell` shows, like an amount, at the end as well. A column can be ordered by when the order config of the service names it, or, when the service has none, unless it is a relation, like zibri's default. Its filter comes from the filter config: a text input for `iLike`, `fuzzy` and `equals` of a string, a select for `equals` of an enum and for a boolean, a multi select for `oneOf` of an enum, and two numbers or a range of days for `range` of a number or a date. A relation to one entity filters by its joinColumn, when the filter config names that with `equals` or `oneOf`: a select or multi select of the first 100 entities of its service (`RELATION_OPTIONS_LIMIT`), by their `label`. `filter: { key, options }` of a column filters by another key the filter config names, like `customerId` for a column that shows the name, and loads its options with `options: () => Promise<InputOption[]>`, which runs in the injection context of the table, once it shows. A path as the key, like `'supplier.name'`, filters by a property inside the object property of the column, by its type, which the filter config names inside the object, `{ supplier: { name: 'iLike' } }`, and the request sends as `{ supplier: { name: '…' } }`, like the filter of an object of zibri.

| Input | Values | Default |
|---|---|---|
| `service` | an `EntityService` | required |
| `label` | `string` | required — what the table shows, above it and next to its buttons, which screen readers say on entering it |
| `hideLabel` | `boolean` | `false` — whether only screen readers read the label, like when a heading above the table says the same |
| `labelLevel` | `HeadingLevel` | none — the level of the heading the label is, like when the table is all of a view, whose heading it then is. It then looks like a heading of that level, `[labelLevel]="1"` like the title of a page |
| `columns` | keys, or `{ key, label?, value?, cell? }` | required |
| `pageSize` | `number` | `10`, from `provideTableConfig` of ui — the user changes it below the table from the `pageSizes` of that config, bind it with `[(pageSize)]` to keep it |
| `paginated` | `boolean` | `true` — false shows the first page alone, of `pageSize` rows, without the pagination and the filters of the columns, like a short list on a dashboard |
| `selectable` | `boolean` | `false` — checkboxes that select rows, bound with `[(selected)]` |
| `opens` | `boolean` | `false` — whether a row opens, which `(opened)` says with the entity |
| `actions` | `TemplateRef` | none — the actions of a row, next to the button that deletes; the template gets the entity as `let-row`, and `ngx-entity-row-actions` in it shows `EntityAction`s, see below |

What you put inside of the table, like a description, shows below its label, in its frame.

The table creates, edits and deletes its entities as well, when you tell it to:

```html
<ngx-entity-table label="Tasks" [service]="taskService" [columns]="['title', 'status']" edit="dialog" canCreate canDelete />
```

| Input | Values | Default |
|---|---|---|
| `edit` | `'dialog'` or `'page'` | `edit` of `provideEntityTableConfig`, none — where the table edits: a row opens its entity in the form of a dialog, or on the page at `:id` below the route of the table; see [pages of an entity](#pages-of-an-entity) |
| `create` | `'dialog'` or `'page'` | `create` of `provideEntityTableConfig`, else where `edit` says — where the table creates, in a dialog or on the page at `new` |
| `dialogSize` | `'md'`, `'lg'` or `'fullscreen'` | `size` of `provideEntityDialogConfig`, `'lg'` — how wide the dialogs that create and edit an entity get at most |
| `dialogFullHeight` | `boolean` | `fullHeight` of `provideEntityDialogConfig`, `false` — whether those dialogs take the full height a modal dialog gets, like for a form with tabs |
| `savingLabel` | `string` | `savingLabel` of `provideEntityFormConfig`, `'Saving…'` — what those dialogs show next to their buttons while they save, which screen readers announce, like `'Testing the connection…'` where the server tests what it is sent first |
| `canCreate` | `boolean` | `false` — a button next to the label that creates an entity, where `create` says |
| `editTitle` | `string` or a function of the entity | the `editTitle` of `provideEntityFormConfig` — the heading of the dialog that edits an entity, like `task => task.title` |
| `createTitle` | `string` | the `createLabel` of `provideEntityTableConfig` and the `createTitle` of `provideEntityFormConfig` — the button that creates an entity and the heading of its dialog, like `'Add a task'` |
| `editActions` | `EntityAction[]` | `[]` — the menu of actions of the dialog that edits an entity, see below |
| `rowColor` | a function of the entity | none — the color a row is drawn on, `'primary'`, `'secondary'`, `'success'`, `'warning'` or `'error'`, like `invoice => invoice.overdue ? 'error' : undefined`; never the only cue, so a column says what it means as well |
| `canDelete` | `boolean` or a function of the entity | `false` — a button in the rows it allows that deletes their entity, after asking, and one in the dialog that edits it |
| `deleteTitle` | `string` or a function of the entity | the `deleteTitle` of `provideEntityDialogConfig` — the question before deleting, like ``task => `Delete "${task.title}"?` `` |
| `deleteParagraphs` | `string[]` or a function of the entity | the `deleteParagraphs` of `provideEntityDialogConfig` — the text below that question |
| `canUpdate` | `boolean` or a function of the entity | `true` — whether the user may change an entity; one they may not opens read-only, with a Close button instead of Save and Cancel in a dialog, and the heading `viewTitle` of `provideEntityFormConfig` |
| `canImport` | `boolean` | `false` — a button next to the label that imports entities from a JSON file, see below |
| `canExport` | `boolean` | `false` — buttons next to the label that export the selected entities as JSON, CSV or XML |
| `bulkActions` | `EntityBulkAction[]` | `[]` — a menu next to the label of what can be done with the selected entities, see below |
| `deleteSelected` | `boolean` | `false` — an item of that menu that deletes the selected entities `canDelete` allows, after one question |

The table loads its page again after an entity was saved or deleted, and `(changed)` says so, like to load what depends on the entities again; it doesn't emit on `reload()`, or when the user closed a dialog without a change. The dialogs are only loaded when they are first opened, so a table that only shows its entities doesn't ship the form. To open them yourself, use the `EntityDialogService` of `@service-soft/ngx-entity/dialog`: `create(service)` and `edit(service, entity)` resolve with the entity the server saved, or `undefined` when the user closed the dialog, and `delete(service, entity)` with whether it was deleted. Each takes a `title`, the one of `edit` also a function of the entity, `create` and `edit` take the `size` and `fullHeight` of their dialog, instead of the ones of `provideEntityDialogConfig`, and the `saveLabel` and `confirm` of the editor, see below, and `injector`, which the form injects from, like `inject(Injector)` of the component that opens it, so its fields get what that component and its route provide, and `edit` takes `readonly`, which only shows the entity, `canDelete`, a button that deletes it after asking, after which it resolves with `undefined` as well and calls `deleted`, and `actions`. The problems of values zibri refused show at their fields, and a value it refused can't be saved again until the user changes it. The first field takes the focus once it rendered, unless the dialog only shows the entity or the user already pressed a key or clicked in it. Escape doesn't close the form, and Cancel asks before the changes are lost.

An `EntityAction` of `@service-soft/ngx-entity/service`, like `{ label: 'Send', run: invoice => invoiceService.send(invoice), enabled: invoice => !invoice.sent, confirm: { title: 'Send the invoice?' } }`, is an item of the menu at the heading of the dialog or the page that edits an entity, which shows while it has any, apart from Save, Cancel and Delete at the bottom. It runs with the entity as the server has it, after its question when it has one, and the buttons wait for it. Its functions, `run`, `label`, `name`, `confirm`, `shown`, `enabled` and the `values` of its form, run in the injection context of the view that shows it, so `run` can `inject()` before it awaits anything: `run: invoice => inject(InvoiceService).send(invoice)`, as can `run`, `confirm` and `appliesTo` of the `bulkActions` of a table. `confirm` may be a function of the entity, which asks nothing for one it resolves undefined for, like `` user => user.deactivated ? undefined : { title: `Deactivate ${user.name}?`, color: 'error' } ``, where `color` is the color of the button that confirms and `cancelLabel` the label of the one that cancels, `confirmCancelLabel` of `provideEntityFormConfig` by default; an error goes to the `ErrorHandler`. An action that changes the entity says what follows it with `after`: `'close'` closes the dialog, whose table then loads its page again, or goes back from the page, and `'reload'` loads the entity again and shows it as the server has it now, asking `canUpdate` and `canDelete` again, like an issued invoice that becomes read-only. Changes the user didn't save are lost either way.

An action that needs values first, like the date and the reason of a reversal, is built with `formAction` of `@service-soft/ngx-entity/entity`, which fits into the same list:

```ts
formAction({
    label: 'Reverse',
    form: { entity: () => JournalEntryReversal, values: entry => ({ text: `Reversal of ${entry.number}` }) },
    confirm: { title: 'Reverse the entry?' },
    run: (entry, reversal) => journalEntryService.reverse(entry, reversal),
    after: 'reload'
})
```

It opens a dialog with the form of the class, whose submit button is the label of the action, starting with the defaults of its properties and `values`; `title`, the label by default, `paragraphs` and `callouts` go above it, the last as boxes of `ui-callout`, like `[{ tone: 'warning', text: 'The E-Bilanz is filed.' }]` for a warning that only applies to some entities. `run` gets the values the browser checked, typed by the class, after the question when the action has one. The dialog stays open while it runs: the problems of values the server refused show at their fields, any other error goes to the `ErrorHandler`, and escape doesn't close it. Cancel closes it right away; with `confirmDiscard` of the form, or `confirmDiscardActionForm` of `provideEntityFormConfig` for every action, it asks first when the user changed a value. `color` of the form colors its submit button, like `'error'` for an action that can't be undone. `entity` runs in an injection context, so it can load a class, like one `EntityDefinitionUtilities.resolveEntityClass` makes of the definition of a request body the api serves. To run actions from a component of your own, provide `EntityActionService` of `@service-soft/ngx-entity/action` in it: `run(action, entity)` resolves with whether the action ran.

The same actions show as buttons in the rows of the table with `ngx-entity-row-actions`, in the template of the actions of a row, where buttons and links of your own can go next to them:

```html
<ngx-entity-table label="Entries" [service]="entryService" [columns]="columns" [actions]="actions" />
<ng-template #actions let-entry><ngx-entity-row-actions [actions]="entryActions" [row]="entry" /></ng-template>
```

They run like in the menu, with their question and their form, and are disabled where `enabled` says so. Their names for screen readers end with the first value of the row, or with `rowName`, unless `name` of the action names them, like `` user => `Roles of ${user.name}` ``, and the table loads its page again once one with `after` ran. `label` may be a function of the entity, like `user => user.deactivated ? 'Activate' : 'Deactivate'`, and `shown` leaves an action out for an entity it doesn't apply to, like `invoice => invoice.issued` for a correction, in the rows and in the menu of the dialog; `enabled` disables one that applies but can't be done right now. One or two actions are buttons with their label, or with their `icon` alone, like `faPause` of `@fortawesome/free-solid-svg-icons/faPause`, named by their name; three or more are the items of a menu behind one button, `rowActionsLabel` of `provideEntityTableConfig` and the first value of the row for screen readers, so a row stays narrow. The button that deletes is an icon as well, also in a row that opens in a dialog, which has it too. Give the actions of rows that open to `editActions` instead, the menu of their dialog, so the rows stay narrow.

With `[(selected)]`, buttons of your own work on the selected entities: an element with the attribute `entityTableAction` inside the table, like `<button ui-button entityTableAction (click)="archive(selected())">Archive</button>`, shows next to its buttons, the rest of what you put inside below its label.

Deleting asks first, with the `deleteTitle` and `deleteParagraphs` of the table or of `EntityDialogService.delete(service, entity, { title, paragraphs })`, each a text or a function of the entity, unless `provideEntityDialogConfig({ confirmDelete: false })` says otherwise for a part of the app; `deleteConfirmation: 'I know that its invoices are deleted with it'` adds a checkbox to check before deleting. The question waits for the deletion with a spinner in its button, and stays open when the server refuses it, whose error goes to the `ErrorHandler`. While the editor saves, Save shows a spinner and the text of `savingLabel` shows next to it; while an action runs, the button of the actions does, as does the button of a row action, and the question of an action without a form waits for it like the one of deleting. `provideEntityTableConfig({ confirmImport: true })` asks before an import, with `importTitle`, `importParagraphs`, `importConfirmLabel` and `importCancelLabel`.

`bulkActions` are what can be done with the selected entities, like recording every selected draft: the items of a menu behind the button `bulkActionsLabel` of `provideEntityTableConfig` (`'With selected'`) above the table, which waits for a selection and shows that it opens a menu. Any of them makes the rows selectable. An action gets the selected entities its `appliesTo` allows, a condition of an entity like `expense => expense.recordedAt == undefined`, and its item is disabled while it applies to none of them. `confirm` asks first, a question or a function of the entities, and runs the action with a spinner in its button, staying open when it fails; `color: 'error'` draws the item of one that takes something away in red, and `icon` shows before its label, like in the menus of rows and of the editor. Once it ran, the table empties the selection and loads its page again, and an error goes to the `ErrorHandler`. `deleteSelected` adds such an item that deletes the selected entities `canDelete` allows, one after another, after asking `deleteSelectedTitle`.

```html
<ngx-entity-table [service]="expenses" [columns]="columns" [canDelete]="isDraft" deleteSelected [bulkActions]="[recordDrafts]" />
```

`canExport` adds buttons above the table that save the selected entities as a file, and makes the rows selectable: JSON as the server answered them, CSV with the headers and texts of the columns (separated by `csvSeparator`, `','` by default), and XML with an element per value. They are built in the browser, by `EntityExportUtilities` of `@service-soft/ngx-entity/export`, which is only loaded on the first export. `canImport` adds a button that imports the entities of a JSON file with the `import` of the service, then loads the page again: a POST to `<baseUrl>/import` with the file in the multipart field `import`, which answers the created entities. zibri's `CrudController` has no such route, so add it to your controller, or override `import`; a refused file goes to the `ErrorHandler`.

`page`, `order`, `filters` and `selected` can be bound two-way to keep them, like in the url, but don't have to be. A changed order or filter goes back to the first page, and a filter the user types in is only sent once they stop typing. The first page is asked for with the filters the table starts with, like `[(filters)]="{ status: 'open' }"`. The page stays while the next one loads, and `reload()` loads it again, like after saving. A page that can't be loaded goes to the `ErrorHandler` of the app, like the dialog of `@service-soft/ngx-error-handling`, and the table keeps the last one, or says that it couldn't be loaded, `loadingFailedLabel` of `provideTableConfig`, in place of its empty state. The texts of booleans come from `provideEntityTableConfig({ yesLabel, noLabel })`, the others from `provideTableConfig` of ui.

# The form of an entity
`ngx-entity-form` of `@service-soft/ngx-entity/form` shows the fields of an entity, by the decorators of its class. Bind the values two-way, and put it inside a `ui-form` with the button that saves, which only submits while every field is valid:

```html
<ui-form (submit)="save()">
    <ngx-entity-form [entity]="entity" mode="update" [problems]="problems()" [(value)]="task" />
    <button ui-button type="submit">Save</button>
</ui-form>
```

```ts
protected readonly entity: EntityClass<Task> = Task;

protected async save(): Promise<void> {
    try {
        this.task.set(await this.taskService.update(this.original, this.task()));
    }
    catch (error) {
        // the problems of the values zibri refused, which show at their fields until the user changes them
        this.problems.set(error instanceof HttpErrorResponse ? error.error?.problems ?? [] : []);
    }
}
```

| Input | Values | Default |
|---|---|---|
| `entity` | the class | required |
| `value` | `Partial<T>` | required — the values, bind them with `[(value)]` |
| `mode` | `'create'` or `'update'` | `'create'` — which of `omitForCreate` and `omitForUpdate` applies |
| `problems` | `ValidationProblem[]` | `[]` — the problems of zibri's error response, shown at the field of their `key`, or above the buttons that save when no field has it, like one of the entity as a whole, until the user changes a value |
| `conflicts` | `EntityFormConflict<T>[]` | `[]` — values someone else saved meanwhile where the user changed them as well, each `{ key, value, entity }` with the entity as it was saved: the field of `key` says what was saved, `conflictLabel` of `provideEntityFormConfig`, with the text of the value like a table shows it and the label of an option that loads, and a button, `useTheirsLabel`, that changes the value to it like the user would. `ngx-entity-editor` gives them |

A field can replace the whole entity, like the history of [@service-soft/ngx-change-sets](https://www.npmjs.com/package/@service-soft/ngx-change-sets) with the entity the server answered after undoing a change set. The form then shows its values in every field, drops the problems, and emits it with `(replaced)`: it is what the server has now, so compare the values with it from then on, like `(replaced)="original = $event"`, and the next `update` sends only what the user changed after it.

`ngx-entity-editor` of `@service-soft/ngx-entity/editor` does all of this for you: a heading, the form, and the buttons that save and cancel. It saves with the service, shows the problems zibri answered at their fields, and emits `(saved)` with the entity the server saved and `(cancelled)`. Save is enabled once the user changed a value, and a button next to it says how many fields they changed and lists them. `[readonly]="true"` only shows the entity, with a Close button that emits `(cancelled)`, and `[canDelete]="true"` adds a button that emits `(deleteRequested)` with the entity, for you to ask and delete it, like with `EntityDialogService.delete`. `[showCancel]="false"` leaves out Cancel and Close, for a page with a back button of its own, and `[showHeading]="false"` its heading, for a page whose own heading names the entity, like above a tab the editor is on. `saveLabel` labels the button that saves, like `'Post entry'`, instead of the `saveLabel` of `provideEntityFormConfig`, and `confirm`, an `EntityActionConfirm` like the one of an action, asks with its `title`, `paragraphs`, `confirmation`, `cancelLabel` and `color` before it saves, whatever `confirmCreate` and `confirmSave` say; the question confirms with the label of that button. `hasUnsavedChanges()` says whether to ask before you leave it. An entity a field replaced the values with is what it compares and saves against from then on, so it is no unsaved change, and so is the entity the server answered once it saved.

Give the editor the entity again when it changes on the server, like when a page listens for the changes of others: the values the user changed stay, and the others show what was saved. A value the user changed that was saved differently meanwhile keeps what the user typed, and its field says what was saved, with a button that takes it; the note goes once the user changes the value, and saving saves the user's value. Another entity, with another id, starts the form again. The dialogs and pages are built on it; use it for a page of your own:

```html
<ngx-entity-editor [service]="taskService" [entity]="task()" title="Edit task" (saved)="close()" (cancelled)="close()" />
```

Without an `entity` it creates one, and without a `title` its heading is the `createTitle` or `editTitle` of `provideEntityFormConfig`. The heading is an `h2`, for a dialog or below the heading of a page; `[headingLevel]="1"` makes it the heading of the page, like the pages of ngx-entity do.

Every row is a grid of 12 columns, in which each field takes the columns of its `defaultWidths`; on a small screen the fields stack, unless their widths say otherwise. `position` places a field: on a `tab` (from 1, the first by default), named by the `tabName` of one of its fields, a text or a function that resolves it in the injection context of the form, like `() => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.postingRules`; in a `row` of that tab; and at an `order` inside the row. `tab: 'last'` is the tab after every numbered one, wherever the property is in the class, like a history: unnamed, its label is the one of the number after the highest tab of the class, `Tab 3` after tab 2. The fields without a row share one after the others, and the fields without an order come last in their row; otherwise they keep the order of the class. A form whose fields are all on one tab shows no tabs. The fields of every tab belong to the form, also of one the user never opened: when one of them is invalid, saving opens its tab and focuses it.

# Pages of an entity
A table with `edit="page"` creates an entity on the page at `new` below its route, and edits one on the page at its id. `EntityRouteUtilities.resolveRoutes` of `@service-soft/ngx-entity/routes` builds both routes; put them next to the route of the table:

```ts
export const routes: Routes = [
    {
        path: 'tasks',
        children: [
            { path: '', component: TasksComponent },
            ...EntityRouteUtilities.resolveRoutes(TaskService, { createTitle: 'New task', editTitle: 'Edit task' })
        ]
    }
];
```

The page loads the entity with the service, shows it in the editor, and goes back to the table once it is saved, or with the Back button at its top, which shows a warning while there are unsaved changes. It is Back rather than Cancel, as a user who only looked at an entity has nothing to cancel. Its titles are the titles of the routes, so they are the headings of the pages and the titles of the tabs of the browser; without them, the headings are the ones of `provideEntityFormConfig`. The page is loaded when it is first opened, so the routes only add a few lines to the bundle that declares them. It asks before the user leaves it with changes they didn't save, and the browser asks as well before the tab is closed or reloaded. A spinner shows while the entity loads; one that can't be loaded goes to the `ErrorHandler` of the app, and the page goes back to the table. Its buttons stay at the bottom of the screen while a long form scrolls. The route gets the service through `ENTITY_SERVICE` of `@service-soft/ngx-entity/service`, which the page injects.

The page doesn't know the inputs of the table, so give it what it offers the user in the options of the routes, through `ENTITY_PAGE_OPTIONS`: `canUpdate`, a `boolean` or a function of the entity, `true` by default, shows an entity the user may not change read-only, with `viewTitle` of `provideEntityFormConfig` as the heading and the title of the tab, as the titles of the route say it is edited; `canDelete`, likewise and `false` by default, adds a button that deletes it after asking and goes back to the table; `actions` are its [actions](#the-table-of-an-entity); and an `editTitle` that is a function of the entity makes the heading and the title of the tab once the entity is loaded:

```ts
...EntityRouteUtilities.resolveRoutes(TaskService, { canUpdate: task => !task.archived, canDelete: true, editTitle: task => task.title })
```

What depends on what the app injects, like the permissions of the user, comes from a function instead, an `EntityRouteOptionsFactory`, which runs in the injection context of the page each time it opens, so a user who logged in after another one gets their own permissions, and makes the same options but the titles of the routes: the pages then have none of their own, and show the one of the route above, or `editTitle`.

```ts
...EntityRouteUtilities.resolveRoutes(TaskService, () => ({ canDelete: inject(AuthService).hasPermission('tasks.delete'), editTitle: task => task.title }))
```

# Leaving unsaved changes
`unsavedChangesGuard` of `@service-soft/ngx-entity/unsaved-changes` asks before the user leaves a route whose component has changes they didn't save, and stays when they keep them. It works for any component that implements `UnsavedChanges`, with a `hasUnsavedChanges()`:

```ts
{ path: 'profile', component: ProfileComponent, canDeactivate: [unsavedChangesGuard] }
```

`UnsavedChangesService.askToDiscard()` asks the same question from code, like the dialogs do on Cancel. The dialog it asks in is loaded when it is first asked.

# Fields of your own
Each kind of field is a component of its own: `string`, `password`, `textarea`, `autocomplete`, `select`, `cards` (the segments or cards of an enum, from `@service-soft/ngx-entity/field-cards`), `number`, `slider`, `boolean`, `date`, `dateRange`, `chips`, `multiSelect` (from `@service-soft/ngx-entity/field-multi-select`), `textareaArray` (from `@service-soft/ngx-entity/field-textarea-array`), `dateArray` and `objectArray`, which a form loads the first time it shows a property of that kind. Replace a kind with your own with `provideEntityFields` of `@service-soft/ngx-entity/field`, as an `import()`, so only the pages that show it load it:

```ts
provideEntityFields({ date: async () => (await import('./calendar-field.component')).CalendarFieldComponent })
```

Your component extends `BaseEntityFieldDirective` of `@service-soft/ngx-entity/field-base`. It gets the `property`, the values of the whole `entity`, `required`, `readonly` and the `problem` of the server, and binds the `value` two-way. `clearable` says that the user may empty the field although it is required, as one of an optional object, which emptying all of its fields leaves out: an input that can't be emptied otherwise, like a select, offers to then. `ngx-entity-field` shows a single field the same way, outside of a form.

The `entity` is bound two-way as well, for a component with an `entityChange`, like one extending `BaseEntityFieldDirective`; one that declares the inputs itself gets it as an input. A field that gets the whole entity from the server, like after undoing a change set, sets it with `this.entity.set(entity)`, as the json the server answered. The form makes its dates like the service does, shows it in every field, and [takes it as saved](#the-form-of-an-entity). Only a field of the entity itself replaces it: a field of an object in it gets the object as its `entity`.

A component that shows nothing at times, like while there is nothing to ask, sets the attribute `data-entity-field-optional` on its outermost element that is empty then. The field then takes no space in the form.

A single property gets a field of its own with `@Property.custom`, loaded the first time a form shows it:

```ts
@Property.custom({ displayName: 'Color', component: async () => (await import('./color-field.component')).ColorFieldComponent, data: ['red', 'green'] })
color!: string;
```

`data` is whatever else the component needs, which it reads from `property().metadata.data`. The value is sent like any other: `update` sends it when it changed, `create` when the values have it. So a value the component never changes, like change sets, is never sent. `isEqual: (a, b) => …` decides whether it changed, for Save, the list of the changes and what `update` sends, instead of comparing by value. A table shows it when it is a text, else a column gives its `value`.

A field that saves its changes on the server itself, right away, like the keys of an account that are created and revoked by requests of their own, injects `EntityServerChanges` of `@service-soft/ngx-entity/field-base`, optional, as every editor provides one, and calls `markChanged()` once the server saved a change. The dialog of the editor then closes with the entity loaded again by `resolveById`, also when the user cancels, so a table of the entities loads its page again. Give such a property `isEqual: () => true` when the form shouldn't count or send what the field changed.

# Configuration
| Provider | Changes |
|---|---|
| `provideEntityFormConfig({ tabLabel, createTitle, editTitle, viewTitle, saveLabel, savingLabel, cancelLabel, closeLabel, backLabel, unsavedChangesLabel, deleteLabel, changesLabel, changesTitle, conflictLabel, useTheirsLabel, confirmCreate, confirmSave, confirmDiscardActionForm, confirmCreateTitle, confirmSaveTitle, confirmParagraphs, confirmCancelLabel, notifyChanges, createdMessage, savedMessage, deletedMessage })` | the label of a tab none of whose fields names it, by default `'General'` for the first tab, where the fields without a tab are, and `Tab 2` and so on for the others, and the headings and buttons of the editor, its dialogs and pages, with the list of the changed fields and what a field says of a value saved meanwhile; with `confirmCreate` or `confirmSave`, the editor asks before it creates or saves, and with `confirmDiscardActionForm` Cancel of the form of an action asks before the values the user changed are lost; with `notifyChanges`, off by default, a snackbar of `@service-soft/ui/snackbar` says `createdMessage`, `savedMessage` or `deletedMessage` once an entity was created, saved or deleted, for changes the page doesn't show by itself |
| `provideEntityFields({ … })` | the components of kinds of fields, see [fields of your own](#fields-of-your-own) |
| `provideEntityTableConfig({ yesLabel, noLabel, createLabel, deleteLabel, createFirstLabel, importLabel, exportLabels, exportFileName, csvSeparator, edit, create, confirmImport, importTitle, importParagraphs, importConfirmLabel, importCancelLabel })` | the texts of booleans in tables and their filters, of the buttons that create, delete, import and export, in place of the table of a oneToMany in the form of a new entity, the name of exported files and the separator of a CSV; where tables edit and create unless they say so, and whether and how they ask before an import |
| `provideEntityDialogConfig({ size, fullHeight, deleteTitle, deleteParagraphs, deleteLabel, keepLabel, confirmDelete, deleteConfirmation })` | how wide and high the dialogs that create and edit an entity are, and whether and how to ask before deleting one. In a component or route, it brings an `EntityDialogService` of its own, so the tables and the code there use it |
| `provideEntityArrayFieldConfig({ … })` | the texts of the tables of arrays and the dialog of an object in one, see [arrays](#arrays) |
| `provideEntityDateRangeFieldConfig({ startLabel, endLabel })` | the labels of the inputs of a date range |
| `provideEntityPasswordFieldConfig({ confirmationLabel, mismatchMessage })` | the label of the input that repeats a password, `displayName => \`Repeat ${displayName}\`` by default, and its error |
| `provideUnsavedChangesConfig({ title, paragraphs, discardLabel, keepEditingLabel, ask })` | the question before changes are lost; `ask: false` lets the user leave without it, and without the one of the browser |

The texts of the fields themselves, like the error messages, come from `provideInputConfig` of `@service-soft/ui/input`, and those of the tables from `provideTableConfig` of `@service-soft/ui/table`.

## Translating
The default texts are `$localize` with an id of their own, like `@@ngx-entity.table.deleteLabel`, so `ng extract-i18n` puts them into the messages of your app, and you translate them like its own texts. The library needs `@angular/localize` for that, `ng add @angular/localize`, also in an app of one language. A build with `localize` fills the texts in, so no part of `@angular/localize` reaches the browser. The defaults are made once a config is injected, so translations an app loads at runtime with `loadTranslations` apply as well. A text of `provideXConfig` replaces the default in every language. So translate a default in your messages, and change it in the config only to say something else: a default the config replaces stays in your messages, though nothing shows it.

German ships with the library: `locale/messages.de.xlf` of the package is an XLIFF 1.2 file with a German target for each of its texts, and its `package.json` names it in `"translations": { "de": "./locale/messages.de.xlf" }`. A merge of the translations of an app's dependencies reads that field and fills these targets into the German messages of the app, so German needs no translation of your own. Only the texts your app uses end up there, since its `ng extract-i18n` decides which units its messages have. Other languages you translate in your messages, like the texts of your entities.

# Moving from ngx-material-entity
It is not finished: arrays of files are still to come. What changed so far:
- `@referencesMany` is `@Property.manyToMany`, whose searchable multi select searches the other entities on the server instead of a dropdown and a table of them, sent as their ids.
- `@file` is `@Property.file`, with `allowedFileTypes` for `allowedMimeTypes` and zibri's `maxSize` (`'10mb'`) for `maxSize`/`maxSizeTotal`. The server keeps the file in a file store and answers a `FileReference`, so a form gets no `FileData` with the bytes. Arrays of files (`multiple`) aren't supported yet: zibri replaces the whole list with the files a body uploads, so a kept file would have to be uploaded again.
- `allowUpdate` and `allowDelete` are `canUpdate` and `canDelete` of the table, and of the options of the routes for the pages, each a `boolean` or a function of the entity. `allowCreate` is `canCreate`, and `allowRead` is `edit` or `opens`.
- Import and export are `canImport` and `canExport` of the table instead of `allowJsonImport` and the multi select actions. The import posts to the same `/import` route with the same `import` field.
- `@referencesOne` is `@Property.manyToOne` (or `belongsToOne`) on the relation, with the id in its `joinColumn`, searched on the server instead of loading every entity. `@hasMany` is `@Property.oneToMany`, whose table filters the other entities by their joinColumn instead of a route of its own below the entity.
- It needs `@service-soft/ui` and Tailwind instead of Angular Material, and no `reflect-metadata`.
- The decorators are `Property.string`, `.number`, `.boolean`, `.date`, `.object` and `.array`, with zibri's option names (`minLength`, `regex`, `enum`, `min`, `after`, `cls`, `items`, …). `isReadOnly` is `readonly`, and the rules that depend on the entity get it typed. `defaultWidths` and `position` stay as they were. A select is a string or number with an `enum`. A password is `password: true`, with `confirmation` for `needsConfirmation`, `confirmationDisplayName` and `passwordStrength` for `displayPasswordStrength`. An `@object` is inline or a `'dropdown'` with `options`, a number with `dropdownValues` has `options`, and an async `dropdownValues` or `autocompleteValues` is `loadOptions`, and an `@array` says what it holds in `items` instead of `itemType`, with `options` for `autocompleteValues`. A string with `autocompleteValues` is `displayStyle: 'autocomplete'` with `options`, a `'daterange'` date is `Property.dateRange` (without the list of its days, `values`), and `@custom` is `Property.custom` with `data` for `customMetadata` and the same `isEqual`; validation is the native one of its component instead of `isValid`. A boolean `'dropdown'` names its answers with `trueLabel` and `falseLabel` instead of `dropdownTrue` and `dropdownFalse`, a date `filter` takes the entity as well, `times`, `minTime` and `maxTime` are what a datetime had, a date range's `minStart`, `maxStart`, `minEnd` and `maxEnd` are `after`, `startBefore`, `endAfter` and `before`, and a slider takes `step` and `formatValue` for `formatThumbLabelValue`; its tick marks are gone. `allowDuplicates` and `change` are as they were, and `omit` of an object as well.
- Entities don't have to be built with `new`: the metadata lives with the class, not the instance.
- `EntityService` takes a filter and an order config typed against the entity, pages on the server, sends only the changed values with `PATCH`, and keeps no cache. The id is `getId`, which reads it with `findId`, which you can override, instead of `entity.id`.
- The form validates with the native rules of the inputs, and shows zibri's problems at their fields.
- The create and edit pages come from `EntityRouteUtilities.resolveRoutes`, with the title of each route as its heading, and `UnsavedChangesGuard` is the function `unsavedChangesGuard` for any component with a `hasUnsavedChanges()`.
- `ngx-mat-entity-table` loaded every entity and searched, sorted and paged them in the browser. `ngx-entity-table` asks the server for one page, ordered and filtered by the configs of the service, and has no search over all columns; `ui-local-table` of `@service-soft/ui/local-table` is the table for rows you have in full.

# License
MIT
