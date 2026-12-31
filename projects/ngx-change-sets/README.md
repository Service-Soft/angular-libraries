# ngx-change-sets
Shows the change sets of an entity as its history, like the ones the `ChangeSetRepository` of [zibri](https://www.npmjs.com/package/zibri) keeps: what happened, when and by whom, and every value before and after. The user can undo a single change set, or roll back to the state after one, from the question that confirms it, which stays open while the api works on it, and while it refuses, which goes to the `ErrorHandler` of your app.

It is built on [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui) and styled with Tailwind CSS. It uses native `<details>`, `<dialog>` and popover elements, and ships no css of its own.

# Table of Contents
- [ngx-change-sets](#ngx-change-sets)
- [Table of Contents](#table-of-contents)
- [Requirements](#requirements)
- [Setup](#setup)
- [Usage](#usage)
- [In a form of ngx-entity](#in-a-form-of-ngx-entity)
- [Changes on their own](#changes-on-their-own)
- [Configuration](#configuration)
  - [Translating](#translating)
- [Moving from ngx-material-change-sets](#moving-from-ngx-material-change-sets)
- [License](#license)

# Requirements
Angular 22 with `@angular/localize`, which [translates the texts](#translating), and Tailwind CSS 4. The change sets, like `ChangeSetEntity` and `ChangeSetType`, come from [zibri-contract](https://www.npmjs.com/package/zibri-contract), the package zibri declares them in.

```sh
npm install @service-soft/ngx-change-sets @service-soft/ui zibri-contract
ng add @angular/localize
```

# Setup
Your Tailwind generates the css. Add both packages to your global stylesheet:

```css
@import "tailwindcss";
@import "@service-soft/ui";
@import "@service-soft/ngx-change-sets";
```

The colors, fonts and radii come from the design tokens of `@service-soft/ui`. See its README for how to override them and how dark mode works.

Extend the `ChangeSetService` and provide it, together with `HttpClient`, which it sends the requests with. `openCreatedBy` is called when the user clicks the name of who made a change set:

```ts
@Service({ autoProvided: false })
export class MyChangeSetService extends ChangeSetService {
    private readonly router: Router = inject(Router);

    override openCreatedBy(changeSet: ChangeSet): void {
        void this.router.navigate(['/users', changeSet.createdBy]);
    }
}

// app.config.ts
providers: [provideHttpClient(), provideChangeSetService(MyChangeSetService)]
```

By default it resets with a `POST` to `${changeSetsApiBaseUrl}/${changeSet.changeSetEntityId}/reset` and rolls back with a `POST` to `.../rollback`, both with `{ changeSetId }` as the body. zibri has no routes for change sets, so write them in your zibri app, with the methods of its `ChangeSetRepository`:

| Route | Calls | Answers |
|---|---|---|
| `POST …/:id/reset` | `resetSingleChangeSetById(id, changeSetId)`, which undoes the change set and keeps the ones after it | its `ResetChangeSetResult`, `{ entity, changedValues }`, with the change sets of the entity |
| `POST …/:id/rollback` | `rollbackToChangeSetById(id, changeSetId)`, which undoes every change set after it and leaves the entity as it made it | the entity, with its change sets |

The entity comes with its change sets, which the component shows, like `ChangeSetEntity` of zibri, and their `createdAt` in nanoseconds, as zibri sends a `bigint`: as a string. Override `resetChangeSet` and `rollbackToChangeSet` for other endpoints, and `resolveCreatedByName` to show the name of a user instead of the id in `createdBy`.

# Usage
```ts
import { ChangeSetsComponent } from '@service-soft/ngx-change-sets/change-sets';
```

```html
<ngx-change-sets changeSetsApiBaseUrl="/api/orders" [(entity)]="order" />
```

| Input | Values | Default |
|---|---|---|
| `entity` | `ChangeSetEntity` | required — bind it with `[(entity)]` to get the entity back after undoing |
| `changeSetsApiBaseUrl` | `string` | required — passed on to the `ChangeSetService` |
| `canResetAndRollback` | `boolean` | `true` — whether the user can undo change sets |
| `canOpenCreatedBy` | `boolean` | `true` — whether the name of who made a change set is a button that calls `openCreatedBy` |

The newest change sets show first, to the nanosecond, 10 at a time. "Show more" adds the next ones and moves the focus to the first new one. The creation can't be reset on its own, and the newest change set is the state already, so it offers no rollback.

# In a form of ngx-entity
With [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity), the change sets are a field of the form of their entity, which you show where and when you want, like on a tab of its own after all others. `ChangeSetsFieldComponent` of `@service-soft/ngx-change-sets/entity-field` is the component of a `@Property.custom` of the `changeSets` of the entity, loaded the first time a form shows it:

```ts
import { ChangeSetsFieldData } from '@service-soft/ngx-change-sets/entity-field';
import { Property } from '@service-soft/ngx-entity/entity';
import { ChangeSet } from 'zibri-contract';

export class Order {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true, display: false })
    id!: string;

    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.custom({
        displayName: 'History',
        component: async () => (await import('@service-soft/ngx-change-sets/entity-field')).ChangeSetsFieldComponent,
        data: { changeSetsApiBaseUrl: '/api/orders' } satisfies ChangeSetsFieldData,
        // a custom field takes half of the form from medium screens on, the history reads best across all of it
        defaultWidths: [12, 12, 12],
        position: { tab: 'last', tabName: 'History' }
    })
    changeSets?: ChangeSet[];
}
```

```ts
// app.config.ts
providers: [provideHttpClient(), provideChangeSetService(MyChangeSetService)]
```

The `ChangeSetService` is the one of [Setup](#setup), and the entity has to come with its change sets, like the `findById` of your zibri controller answers it with `{ relations: { changeSets: { changes: true } } }`. A table of ngx-entity edits the row its page read, which a list usually reads without them, so open the entity by its id first, or edit it on the page of `edit="page"`, which loads it by its id.

| `data` | Values | Default |
|---|---|---|
| `changeSetsApiBaseUrl` | `string` | required — passed on to the `ChangeSetService` |
| `canResetAndRollback` | `boolean` | `canResetAndRollback` of `provideChangeSetsConfig` — never while the field is `readonly` |
| `canOpenCreatedBy` | `boolean` | `canOpenCreatedBy` of `provideChangeSetsConfig` |

Undoing a change set hands the form the entity the server answered, so every field shows its values, and the editor, its dialogs and pages take it as saved: it is no unsaved change, and saving sends only what the user changes after it. The field never changes the change sets itself, so they are never sent, not with the changes of an entity and not with a new one. A new entity has none yet, so the field says that they show once it is saved, the text `createFirstLabel` of `provideChangeSetsFieldConfig`.

`@service-soft/ngx-entity` is an optional peer: only `@service-soft/ngx-change-sets/entity-field` needs it.

# Changes on their own
The values before and after, as a change set shows them, without its history, like the values an approval request would change. `ChangesComponent` of `@service-soft/ngx-change-sets/changes` takes any list of a `key`, a `previousValue` and a `newValue`: the `changes` of a `ChangeSet`, or the `ApprovalValueChangeModel`s of [zibri-contract](https://www.npmjs.com/package/zibri-contract):

```ts
import { ChangesComponent } from '@service-soft/ngx-change-sets/changes';
```

```html
<ngx-changes [changes]="changeSet.changes" />
```

Dates among the values show with their day and time in the language of the app, its `LOCALE_ID`, like `10/12/2026, 02:30 PM` in `en-US` and `12.10.2026, 14:30` in `de`, or in the `dateFormat` of `provideChangesConfig` when it sets one, lists of simple values on one line, objects as indented json, and a value that isn't there as a dash. It shows nothing without changes. Change the format and the headers of its columns, `labels: { key, previousValue, newValue }`, with `provideChangesConfig`, like `provideChangeSetsConfig` below. `<ngx-change-sets>` shows its values with this component, with the `valueDateFormat` and the labels of `provideChangeSetsConfig`, so `provideChangesConfig` doesn't change them there.

# Configuration
`provideChangeSetsConfig` sets the defaults for the whole app, or for a part of it when you add it to the providers of a component. Values you leave out keep the defaults of the parent, labels and dialog texts included:

```ts
provideChangeSetsConfig({
    dateFormat: 'MM/dd/yyyy h:mm a',
    labels: { types: { [ChangeSetType.UPDATE]: 'Edited' } }
})
```

| Option | Default |
|---|---|
| `dateFormat` | `undefined` — the date of a change set: its day and time in the `LOCALE_ID` of the app, or a fixed format of Angular's `DatePipe`, like `'dd.MM.yyyy HH:mm'` |
| `valueDateFormat` | `undefined` — dates among the changed values, like `dateFormat` |
| `pageSize` | `10` — how many change sets show at first, and how many each "show more" adds |
| `canResetAndRollback` | `true` |
| `canOpenCreatedBy` | `true` |
| `showEmptyCreatedBy` | `false` — whether change sets without `createdBy` show the name `resolveCreatedByName` returns, like `'System'` |
| `labels` | the English texts of the component, to translate them |
| `resetConfirmDialogData`, `rollbackConfirmDialogData` | the title, text and buttons of the questions before undoing |

## Translating
The default texts are `$localize` with an id of their own, like `@@ngx-change-sets.change-sets.showMore`, so `ng extract-i18n` puts them into the messages of your app, and you translate them like its own texts. The library needs `@angular/localize` for that, `ng add @angular/localize`, also in an app of one language. A build with `localize` fills the texts in, so no part of `@angular/localize` reaches the browser. The defaults are made once a config is injected, so translations an app loads at runtime with `loadTranslations` apply as well. A text of `provideChangeSetsConfig` replaces the default in every language. So translate a default in your messages, and change it in the config only to say something else: a default the config replaces stays in your messages, though nothing shows it.

German ships with the library: `locale/messages.de.xlf` of the package is an XLIFF 1.2 file with a German target for each of its texts, and its `package.json` names it in `"translations": { "de": "./locale/messages.de.xlf" }`. A merge of the translations of an app's dependencies reads that field and fills these targets into the German messages of the app, so German needs no translation of your own. Only the texts your app uses end up there, since its `ng extract-i18n` decides which units its messages have. Other languages you translate in your messages.

# Moving from ngx-material-change-sets
- It needs `@service-soft/ui` and Tailwind instead of Angular Material and the Font Awesome packages. Import from `@service-soft/ngx-change-sets/change-sets`.
- `<ngx-mat-change-sets [entity]>` is `<ngx-change-sets [(entity)]>`. The `config` input is gone: the labels, formats and dialog texts are set with `provideChangeSetsConfig`, and `canResetAndRollback` and `canOpenCreatedBy` are inputs, which only take booleans.
- `BaseChangeSetService` is `ChangeSetService`. It injects `HttpClient` itself, so your class needs no constructor, and it is provided with `provideChangeSetService(MyChangeSetService)` instead of the `NGX_CHANGE_SET_SERVICE` token. Its label and format properties moved to `provideChangeSetsConfig`.
- `getDisplayValueForCreatedBy` is `resolveCreatedByName`, `displayValueForEmptyCreatedBy` is `showEmptyCreatedBy`. `getOperationName` is replaced by the labels in `labels.types`, and `shortDateFormat` is gone: long dates wrap on narrow screens instead.
- `ConfirmDialogData` comes from `@service-soft/ui/dialog` and needs a `title`, which names the dialog for screen readers.
- `ChangeValuePipe` and `ValueType` are no longer exported. Only ISO date strings among the values are shown as dates now, not every string `new Date()` accepts, like `'1'`.
- The change sets are the ones of zibri instead of lbx-change-sets: `createdAt` is a string of nanoseconds, `createdBy` and the values of a change may be `null`, and reset answers `{ entity, changedValues }` instead of the entity.
- A rollback leaves the entity as the change set it rolls back to made it, and keeps that change set, like `rollbackToChangeSet` of zibri. The default texts of its dialog say so.
- `ChangeSetSoftDeleteEntity` is `SoftDeleteEntity`, with the `deletedWith` of zibri.

# License
MIT. The icons are [Font Awesome Free](https://fontawesome.com) icons, licensed under CC BY 4.0.
