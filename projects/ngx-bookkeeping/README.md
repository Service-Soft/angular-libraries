# ngx-bookkeeping
The views of double-entry books kept by your api: the journal, a form that posts a balanced entry, the ledger of an account, the trial balance, the balance sheet, the income statement, the fiscal years with their closing and their export for a tax audit, and the E-Bilanz with its preparation and filing. Every amount is written in the language of your app with the currency of the books, and every balance is the one your api answers: the views add up nothing but the lines of the entry being typed.

It reads and posts the books through the models of [zibri-contract](https://www.npmjs.com/package/zibri-contract), like `JournalEntryDetailsModel` and `BookkeepingStatementModel`, which any api can answer; the bookkeeping plugin of [zibri](https://www.npmjs.com/package/zibri) is one that does. It is built on [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui), shows the messages of the api with [@service-soft/ngx-error-handling](https://www.npmjs.com/package/@service-soft/ngx-error-handling), and is styled with Tailwind CSS.

The accounts, the settings of the books, the posting rules and the expenses are plain lists, which you build with the tables and forms of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity).

# Table of Contents
- [ngx-bookkeeping](#ngx-bookkeeping)
- [Table of Contents](#table-of-contents)
- [Requirements](#requirements)
- [Setup](#setup)
- [Days and amounts](#days-and-amounts)
- [The journal](#the-journal)
- [The entry form](#the-entry-form)
- [The ledger](#the-ledger)
- [The trial balance](#the-trial-balance)
- [The balance sheet and the income statement](#the-balance-sheet-and-the-income-statement)
- [The fiscal years](#the-fiscal-years)
- [The expenses](#the-expenses)
- [The E-Bilanz](#the-e-bilanz)
  - [Filing it step by step](#filing-it-step-by-step)
    - [Correcting it once it is filed](#correcting-it-once-it-is-filed)
  - [Sending it](#sending-it)
    - [Waiting for the result](#waiting-for-the-result)
  - [Enabling sending and the download](#enabling-sending-and-the-download)
  - [The routes of the E-Bilanz](#the-routes-of-the-e-bilanz)
  - [Configuring the E-Bilanz](#configuring-the-e-bilanz)
- [Downloads](#downloads)
- [The routes of the api](#the-routes-of-the-api)
- [Configuration](#configuration)
  - [Translating](#translating)
- [License](#license)

# Requirements
Angular 22 with `@angular/localize`, which [translates the texts](#translating), and `@angular/aria`, which the account inputs are built on, and Tailwind CSS 4. The models come from [zibri-contract](https://www.npmjs.com/package/zibri-contract) 3.4 or later.

```sh
npm install @service-soft/ngx-bookkeeping @service-soft/ngx-error-handling @service-soft/ui @angular/aria zibri-contract
ng add @angular/localize
```

# Setup
Your Tailwind generates the css. Add the packages to your global stylesheet:

```css
@import "tailwindcss";
@import "@service-soft/ui";
@import "@service-soft/ngx-error-handling";
@import "@service-soft/ngx-bookkeeping";
```

Give it the url of the bookkeeping routes of your api, and `HttpClient`, which it sends the requests with:

```ts
// app.config.ts
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';

export const appConfig: ApplicationConfig = {
    providers: [
        provideHttpClient(),
        provideRouter(routes, withComponentInputBinding()),
        provideBookkeepingConfig({ baseUrl: 'https://api.example.com/bookkeeping' })
    ]
};
```

```ts
// app.routes.ts
export const routes: Routes = [
    {
        path: 'bookkeeping/journal',
        title: 'Journal',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/journal')).JournalComponent
    },
    {
        path: 'bookkeeping/entries/new',
        title: 'New entry',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/journal-entry-form')).JournalEntryFormComponent
    },
    {
        path: 'bookkeeping/ledger',
        title: 'Ledger',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/ledger')).LedgerComponent
    },
    {
        path: 'bookkeeping/trial-balance',
        title: 'Trial balance',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/trial-balance')).TrialBalanceComponent
    },
    {
        path: 'bookkeeping/balance-sheet',
        title: 'Balance sheet',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/balance-sheet')).BalanceSheetComponent
    },
    {
        path: 'bookkeeping/income-statement',
        title: 'Income statement',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/income-statement')).IncomeStatementComponent
    },
    {
        path: 'bookkeeping/fiscal-years',
        title: 'Fiscal years',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/fiscal-years')).FiscalYearsComponent
    }
];
```

Every view is an entry point of its own, so each page loads only its own code. They read the `BookkeepingService` and the config of `@service-soft/ngx-bookkeeping/api`. The headline of each page is yours, like the `title` of its route; the headings inside the views start at the `headingLevel` of the config, `2` by default.

# Days and amounts
The books are kept by days, which the api holds as their midnight UTC: the start of a fiscal year, or the posting day of an entry. The date inputs of ui hold the midnight of a day in the time zone of the browser, so the views send the same day the user chose wherever the browser is, and show the days of the api as they are. They are written with `Intl` in the `LOCALE_ID` of your app, like the date inputs write them, `12/31/2026` in `en-US` or `31.12.2026` in `de`, so a day reads the same in a list as in an input; `dateFormat` of the config changes the options. `BookkeepingDayUtilities` of the api entry point converts both ways for code of your own.

Amounts are the decimal strings of the api, like `'1190'` or `'-350.5'`. The views write them with `Intl` in the `LOCALE_ID` of your app, in the currency of the settings of the books (`GET /settings`), with its minor units, like `€1,190.00` in `en-US` or `1.190,00 €` in `de`. `BookkeepingAmountUtilities` has the same for your own code. A balance is never added up in the browser: each is the one the api answers.

# The journal
```html
<ngx-journal />
```

The entries of a fiscal year, the one of today at first or the latest, by posting day and number, 20 to a page. Each shows its number, its text, its posting day, the day and number of its document, and its lines with their accounts and amounts. A period narrows it to some days of the fiscal year, and an account to the entries that book on it. The api filters and pages them, `GET /entries`, so the browser loads one page at a time however long the year is, and a filter starts over on the first page. Below the journal are the debits and the credits of every entry that matches, as the api adds them up, with an account of only its lines on that account. The journal of the period downloads as the pdf of `GET /reports/journal.pdf`.

A reversal says that it is one, and a reversed entry, which the api names by its `reversedByEntryId`, that it is reversed; both say by which entry when that is on the page. The others have a button that reverses them: a dialog asks for the day of the reversal, today at first, and its reason, its text, and reverses the entry once the user confirms with both. A refusal of the api, like for a day of a closed fiscal year, shows its message in the dialog. The journal then loads again, says that the entry was reversed and by which, and shows the reversal next to it.

# The entry form
```html
<ngx-journal-entry-form (posted)="onPosted($event)" />
```

Posts an entry: the days of its document and of its posting, today at first, the number of its document, which is optional, its text, and two or more lines, each on an open account, searched by number and name, with a debit or a credit. Lines are added and removed below them. The debits, the credits and their difference show while the user types, added up in minor units, so `0.1` and `0.2` are `0.30`.

The browser submits the form only once it is valid: a line without an amount or with both says so at its debit, and an entry whose sides differ is refused with "The debits and the credits differ by €200.00. An entry is posted once both are equal." That error is set on a hidden input with `setCustomValidity()`, which keeps the form from submitting like any invalid control, so an unbalanced entry is never sent. It shows below the sums, in a live region, and describes the button that adds a line, which gets the focus.

Once the api posted the entry, the form says so with its number, emits it on `posted`, and starts over with the same days. A refusal of the api, like for a day in a closed fiscal year, shows its message and keeps what the user typed.

# The ledger
```html
<ngx-ledger />
<ngx-ledger [(accountId)]="accountId" />
```

What was booked on an account in a fiscal year, or in a period of it: the balance before, each line with its day, entry, document, text, amount and the balance after it, the sums of both sides and the balance after. A balance shows its side after its amount, `Dr` or `Cr` (`S` or `H` in German), which screen readers read as the word. Bind `accountId` to choose the account from your app, like from the url.

# The trial balance
```html
<ngx-trial-balance />
```

The trial balance (Summen- und Saldenliste) of a fiscal year: the debits and the credits of every account booked on, and its balance in the column of its side, up to a day of the year the user chooses or to its end, with the sums of every column as the api answers them.

# The balance sheet and the income statement
```html
<ngx-balance-sheet />
<ngx-income-statement />
```

A statement of a fiscal year: its positions in their order, each indented by its depth and the ones with positions below them in bold, with the amount of the year and the one of the year before, and below the result of the year. The column of a balance sheet is headed by its day, the one of an income statement by its fiscal year. A badge says whether the statement is final, as its fiscal year is closed and the statement the one archived then, or preliminary.

Accounts with a balance but no position in the statement show in a warning below it, each with its amount, as their balance is in none of the positions.

The forms a statement can be shown in are the api's, `GET /fiscal-years/:id/statement-forms`, with their names in the language of the request. The statement shows the one that applies to the fiscal year, like the shortened form of a micro corporation, and a select offers the others where there are any, the applying one marked as "(the form of the fiscal year)". A form chosen stays until another fiscal year is chosen.

`<ngx-statement type="BALANCE_SHEET" />` of `@service-soft/ngx-bookkeeping/statement` is the same, by its type.

# The fiscal years
```html
<ngx-fiscal-years />
<ngx-fiscal-years canReopen />
```

A table of the fiscal years, the latest first, each with its days and whether it is open or when it was closed, and below it adding one: the first from the day the user gives, every later one from the day after the last, each up to the day the user gives or the default of the api. The fiscal year opened from the table, the one of today at first, shows below, its heading taking the focus:

- **For the statements**: its average number of employees and the note below the balance sheet, and for the first fiscal year of the books what the company was before it, founded in it or of which size class. Saved while the year is open, and shown as it was closed with afterwards. Name the size classes of your api with `sizeClasses` of the config.
- **Closing**: the entries the conformances of the api propose before closing, like the legal reserve of a UG, each with who proposes it (`conformances` of the config names them), its day and its lines. Each is posted after the user confirms it. Then the user chooses the open equity account the result goes to, and closes the year after confirming that as well; the next fiscal year then shows in the table. A refusal, like while a proposal isn't posted, shows the message of the api.
- **Reopening**, with `canReopen`, like with `bookkeeping.reopen-fiscal-year`: a closed fiscal year has a button that reopens it to correct its books. A dialog says what that does: the closing is reversed, and the opening balances of the next fiscal year, so the year can be posted to and closed again, and nothing is deleted, the entries of the closing and the statements archived at it are kept. The user gives the reason, which is required, up to 500 characters, and the text of the reversals. A fiscal year whose E-Bilanz is filed is only reopened to correct it: the dialog says so, and a checkbox that the reopening is to correct the filed E-Bilanz is required, which sends `forCorrection: true`. The api asks for a second factor, which the `authInterceptor` of [@service-soft/ngx-auth](https://www.npmjs.com/package/@service-soft/ngx-auth) asks the user for. A refusal of the api, like while the next fiscal year is closed and is reopened first, or while a transmission of its E-Bilanz runs or has a result that is not known, shows its message in the dialog. Once reopened, the year shows as open, and its closing as above. Its default is `canReopen` of the config, `false`.
- **Export for a tax audit**: downloads the zip archive of the fiscal year, with its documents or without.

The fiscal years know nothing of the E-Bilanz, so whether its E-Bilanz is filed comes from a `FiscalYearFilingResolver` you provide where they show, like the `EBilanzService`, which loads the E-Bilanz of the fiscal year when the dialog opens:

```ts
// app.routes.ts
import { EBilanzService, provideFiscalYearFilingResolver } from '@service-soft/ngx-bookkeeping/api';

{
    path: 'bookkeeping/fiscal-years',
    title: 'Fiscal years',
    providers: [provideFiscalYearFilingResolver(EBilanzService)],
    loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/fiscal-years')).FiscalYearsComponent
}
```

Without one, the dialog doesn't know, and lets the user say whether the accounts of the year are filed already and the reopening is to correct them, which isn't required then. An app with accounts filed some other way provides a resolver of its own, any injectable with `resolveFiled(fiscalYearId)`.

# The expenses
```html
<ngx-expenses [canManage]="mayManageExpenses" />
<ngx-expense-form [expense]="expense" [correcting]="false" (saved)="onSaved($event)" (cancelled)="onCancelled()" />
```

The expenses of the books, the latest document first, 20 to a page. A search finds them by their document number or the name of their supplier; the api searches and pages them, `GET /expenses`, and a search starts over on the first page. Each shows the day and number of its document, its supplier, its total with VAT, whether it is a draft, recorded, the correction of another or corrected, by which when that is on the page, which the api names by its `correctedByExpenseId`, and its due date. An expense with a receipt downloads it.

With `canManage`, which `canManageExpenses` of the config sets for the whole app, like for `bookkeeping.expenses.manage`, "New expense" opens the form in a dialog, and a draft is edited there too. A draft is recorded, which posts it on its document date, or deleted, each after a question of the config. A recorded expense isn't changed or deleted but corrected, once: the form starts with its values, and the api records the correction in its place and reverses its entry. The list then loads again and says what happened. A refusal of the api, like for a day of a closed fiscal year, shows its message.

The form takes the supplier, with an optional address and VAT ID, the number and day of the document, an optional due date, the open account the amounts before tax are posted on, and the amounts per VAT rate. The VAT of a rate follows its net times the rate, rounded to the cent, until the user types the one the document states, and again once they empty it. A rate is entered once, and the total shows while the user types. A receipt, a pdf or an image, is uploaded once before the expense is saved, also when the api then refuses the expense, and archived unchanged. `ngx-expense-form` is the form on its own, which emits the expense the api saved on `saved`.

# The E-Bilanz
```html
<ngx-e-bilanz canPrepare canTransmit canManage />
```

The E-Bilanz of a closed fiscal year, the latest at first, which a German company keeping balance sheets files with the tax administration, § 5b EStG. It has a config of its own, `provideEBilanzConfig` of `@service-soft/ngx-bookkeeping/api`, with the url of its routes, beside the books of `provideBookkeepingConfig`, whose days, amounts and heading level it uses:

```ts
// app.config.ts
import { provideBookkeepingConfig, provideEBilanzConfig } from '@service-soft/ngx-bookkeeping/api';

export const appConfig: ApplicationConfig = {
    providers: [
        provideHttpClient(),
        provideBookkeepingConfig({ baseUrl: 'https://api.example.com/bookkeeping' }),
        provideEBilanzConfig({ baseUrl: 'https://api.example.com/e-bilanz' })
    ]
};
```

```ts
// app.routes.ts
{
    path: 'bookkeeping/e-bilanz',
    title: 'E-Bilanz',
    loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/e-bilanz')).EBilanzComponent
}
```

Above its tabs, a select chooses the fiscal year, and the heading shows the status of its E-Bilanz (not prepared, prepared, prepared before the books changed, filed, or filed and being corrected) and its deadline. The tabs:

- **Filing**: the steps of filing it, see [filing it step by step](#filing-it-step-by-step).
- **Records**: each preparation, test, transmission and filing by hand, with when it was recorded, the ticket of a transmission and where it stands (started, accepted, refused, failed, result not known, or not received), what the tax administration answered or what failed, and its protocol to download from the `url` the api gives it. A transmission has two records: the one it started with, and the one of its result. A preparation that corrects a filed E-Bilanz names the record it corrects, by its `correctsFilingId`, and what it corrects.
- **Account mappings**, with `canManage`: the accounts mapped to a position of their own, and the accounts the findings say need a position, with their balance in the fiscal year. The user maps an account, changes a mapping and removes it.
- **ELSTER certificate**, with `canManage`: whether one is uploaded and when, and uploading a new one with its PIN, which is sent once and never shown again.

`canPrepare`, `canTransmit` and `canManage` are what the user may do, like with `bookkeeping.e-bilanz.prepare`, `.transmit` and `.manage`; the view needs `bookkeeping.e-bilanz.read`. Without one, its buttons and tabs don't show. Their defaults are `canPrepare`, `canTransmit` and `canManage` of `provideEBilanzConfig`, `false`.

## Filing it step by step
The tab of filing it has four steps, `ui-stepper` of [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui). It opens at the step of how far the E-Bilanz is: preparing it while it isn't prepared, reviewing it once it is, the last step once a test of it was accepted, and every step done once it is filed, with how and when it was filed. A step opens once the one before is done, and the user goes back to a done step by its name. Going to a step or a tab sends nothing.

1. **Prepare**: the user chooses the balance sheet, the commercial one that is the tax balance sheet as well (Einheitsbilanz) or a tax balance sheet of its own. There is no default, as both are legitimate; once it is prepared, the step shows the one it was prepared with. The preview (`POST /fiscal-years/:id/preview`) shows the E-Bilanz as the books state it and keeps nothing. For each row of the statement of changes in fixed assets a finding names, the inputs of the figures the books don't state show, those of the latest preparation at first. "Prepare" prepares exactly what was previewed, once it needs nothing more, and the review opens. The review only opens once it is prepared as the books state it.
2. **Review**: what it needs, each finding with the position, the field or the account it is about, linked to the figures, the row or the account that changes it, and the message of the api. A link opens the step or the tab of what it links to, and moves the focus there. Then the content, of the preview or of the latest preparation, with the version of its taxonomy, its balance sheet and the company with its tax number, in a tab each for the balance sheet, the income statement and the statement of changes in fixed assets. Each position is indented by its depth with its amount, NIL for a position the tax administration asks for that the books don't state, and the accounts it is made of below it; each row of the fixed assets is indented by the row it is summed into. The company is the one of the settings of the books (`PATCH /settings` with `company`), not of the E-Bilanz.
3. **Test**: sends it as a test. Whoever files it by hand goes on without one.
4. **Send or file by hand**: sends it for real, or downloads it and marks it as filed by hand. Its last button shows the records.

When the books changed since it was prepared, it opens at preparing it again, and says why.

### Correcting it once it is filed
A filed E-Bilanz is corrected (Berichtigung, § 153 AO) by preparing it again, like after [reopening its fiscal year](#the-fiscal-years), correcting the books and closing it again, or once only what it states beside the books changed, like an account mapping or the company. Its status is then "Filed, being corrected", and it opens at preparing it with a note on how. The step that prepares it then asks what the correction corrects, the `revisionStatus` of the `EBilanzPreparationInputModel`, which the api requires once it is filed and refuses before. There is no default, as only the user knows, and each choice says when it applies:

| Choice | `revisionStatus` | When |
|---|---|---|
| Errors corrected | `corrected` | The balance sheet or the income statement had an error, which is fixed now (berichtigt, § 4 (2) sentence 1 EStG) |
| A choice changed | `changed` | Nothing was wrong, but a choice the law allows is made differently now, like how an asset is valued (geändert, § 4 (2) sentence 2 EStG) |
| Both | `corrected-and-changed` | An error is fixed, and a choice is made differently as well |
| Only more detail | `more-detail` | The same figures as filed, only with more detail, like the accounts of each position |
| Another correction | `other-correction` | Only something outside the balance sheet and the income statement changed, like the details of the company (sonstige Korrektur) |

The preview and the preparation send it, so what is previewed is what is prepared. The correction is then tested and filed like the first E-Bilanz, and the filed one says how to correct it.

## Sending it
Nothing is ever sent by itself: every request that files the E-Bilanz is one the user pressed a button for. It is sent from the app, or filed by hand, which never needs a test.

| Button | Step | Needs | Disabled while |
|---|---|---|---|
| Send as a test | Test | `canTransmit` | the app can't send it, it isn't prepared, the books changed since, it is filed as prepared, a transmission runs, or a test has a result that is not known |
| Send to the tax administration | Send or file by hand | `canTransmit` | as above, with a transmission for real whose result is not known, and until a test of the same content was accepted |
| Download, one per exporter of the api | Send or file by hand | `canPrepare` | the app has no exporter, it isn't prepared, or the books changed since |
| Mark as filed by hand | Send or file by hand | `canTransmit` | it isn't prepared, the books changed since, it is filed as prepared, or a transmission runs |

A disabled button says why and how to enable it, in words for its users: while the app can't send it, "Sending isn't set up in this app. Download the file, file it with another program and mark it as filed here. To send from here, ask your administrator to set up sending.", and to a user with `canManage` while no certificate is uploaded, that sending needs it as well. The view doesn't show the `transmitterUnavailableReason` of the api, which names what a developer sets up. Sending for real asks first, naming the company, its tax number, the fiscal year, when it was prepared, its taxonomy, its balance sheet and its accepted test, and that it is final; cancelling sends nothing. The api asks for a second factor of the user for it, which the `authInterceptor` of [@service-soft/ngx-auth](https://www.npmjs.com/package/@service-soft/ngx-auth) asks the user for with its `secondFactorPrompt`; without it, or when the user cancels, the view shows the refusal of the api. Marking it as filed by hand asks for the transmission protocol, which is required.

### Waiting for the result
The api sends in the background, as a transmission can take minutes: both routes answer `202` with the record the transmission started with, whose `status` is `transmitting`. Above the steps, the view then says "Sending to ELSTER… This can take several minutes. You can leave this page; the result is recorded.", and every button that sends waits. It loads the E-Bilanz again (`GET /fiscal-years/:id`) after 2 seconds, then each time half as long again as before, up to every 20 seconds, until the transmission in its `transmissions` has another `status`, also when it was opened while one ran. It stops once it has the result, or once the view is destroyed. Loading it again only reads: nothing is sent again, and nothing is retried. Then it says the result: accepted, refused with what the tax administration answered, or failed, with what failed, the `paragraphs` of its `error`, and that nothing was sent when the api says so (`mayHaveBeenSent` is false), after which it can be sent again.

A transmission whose result is not known, `unknown` or `failed` while it `mayHaveBeenSent`, may have reached the tax administration. The view warns "It may have been sent. Check in ELSTER whether it arrived before you do anything else.", with when it started and what failed, and no transmission of its kind, a test or one for real, is sent until it is settled. A user with `canTransmit` settles it once they checked ELSTER: it arrived, so they mark the E-Bilanz as filed by hand with the protocol of ELSTER, offered for a transmission for real, or it didn't, so they say "ELSTER did not receive it". A question says that it is only confirmed after checking ELSTER, and that sending it again files it twice if it did arrive; once confirmed, `POST /fiscal-years/:id/transmission-not-received` records each such transmission as `not-received`, with a second factor the `authInterceptor` asks for like for sending, and it can be sent again.

## Enabling sending and the download
Whether the E-Bilanz can be sent from the app is `transmitterConfigured` of the `EBilanzStateModel` the api answers, and what it can be downloaded as is its `exporters`. With the E-Bilanz plugin of zibri, see [filing the E-Bilanz](https://service-soft.github.io/zibri/plugins/e-bilanz/):

- **Sending** needs a transmitter, an `EBilanzTransmitterInterface` you provide with `E_BILANZ_TRANSMITTER_DI_VARIANT`, such as one sending through ERiC, and the ELSTER certificate of the company with its PIN, which a user with `canManage` uploads in the tab of the certificate. None is registered for you, so an app starts with filing by hand.
- **The download** needs an exporter, an `EBilanzExporterInterface` you provide with `E_BILANZ_EXPORTER_DI_VARIANT`, such as `XbrlEBilanzExporter`, which writes the XBRL the tax administration takes.

## The routes of the E-Bilanz
The `EBilanzService` sends these requests below the `baseUrl` of `provideEBilanzConfig`, as the `EBilanzController` of the E-Bilanz plugin of zibri answers them, with the models of zibri-contract. Change the paths with `paths` of `provideEBilanzConfig`.

| Request | Answers | Permission in zibri |
|---|---|---|
| `GET /fiscal-years/:id` | the `EBilanzStateModel` | `bookkeeping.e-bilanz.read` |
| `POST /fiscal-years/:id/preview` with an `EBilanzPreparationInputModel` | the `EBilanzPreviewModel`, the content and the findings | `bookkeeping.e-bilanz.read` |
| `POST /fiscal-years/:id/preparation` with an `EBilanzPreparationInputModel` | the `EBilanzFilingModel`, with the `correctsFilingId` of a correction | `bookkeeping.e-bilanz.prepare` |
| `GET /fiscal-years/:id/export?exporter` | the file of the exporter | `bookkeeping.e-bilanz.prepare` |
| `POST /fiscal-years/:id/test-transmission` | `202` and the `EBilanzFilingModel` it started with, `transmitting` | `bookkeeping.e-bilanz.transmit` |
| `POST /fiscal-years/:id/transmission` | the same, with a second factor | `bookkeeping.e-bilanz.transmit` |
| `POST /fiscal-years/:id/transmission-not-received` | every `EBilanzFilingModel` it wrote, with a second factor | `bookkeeping.e-bilanz.transmit` |
| `POST /fiscal-years/:id/manual-filing` with the part `protocol` | the `EBilanzFilingModel` | `bookkeeping.e-bilanz.transmit` |
| the `url` of the `protocol` of a record, `GET /:id/files/protocol` in zibri | the protocol | `bookkeeping.e-bilanz.read` |
| `GET /settings` | the `EBilanzCertificateSettingsModel`, when the certificate was uploaded | `bookkeeping.e-bilanz.read` |
| `PUT /settings/certificate` with the parts `certificate` and `pin` | the same | `bookkeeping.e-bilanz.manage` |
| `GET /account-mappings` | every `EBilanzAccountMappingModel`, the accounts mapped to a position of their own | `bookkeeping.e-bilanz.read` |
| `PUT /account-mappings/:accountId` with an `EBilanzAccountMappingChangeModel` | the `EBilanzAccountMappingModel` | `bookkeeping.e-bilanz.manage` |
| `DELETE /account-mappings/:accountId` | nothing | `bookkeeping.e-bilanz.manage` |

The view also reads `GET /settings`, `GET /accounts`, `GET /fiscal-years` and, for the balances of accounts without a position, `GET /reports/trial-balance` of the books.

## Configuring the E-Bilanz
`provideEBilanzConfig` sets the `baseUrl` of the E-Bilanz and the defaults of its view, for the whole app, or for a part of it when you add it to the providers of a component or route. Values you leave out keep the ones of the parent, single paths and labels included:

| Option | Default |
|---|---|
| `baseUrl` | required — the url of the E-Bilanz routes of your api |
| `paths` | the paths of [the routes of the E-Bilanz](#the-routes-of-the-e-bilanz), like `{ preview: 'preview', certificate: 'settings/certificate' }` |
| `canPrepare`, `canTransmit`, `canManage` | `false` — the defaults of `canPrepare`, `canTransmit` and `canManage` of the view |
| `labels` | the English texts of the view, by part: `common`, `preparation`, `review`, `filing`, `records`, `accountMappings` and `certificate` |

Its days, amounts and heading level are those of `provideBookkeepingConfig`, its texts are [translated](#translating) like the others, with ids like `@@ngx-bookkeeping.api.eBilanz.filing.testTransmission`, and the stepper's own buttons, like "Next", are those of `provideStepperConfig` of `@service-soft/ui/stepper`.

# Downloads
Every report downloads as a pdf, the one your api renders, with the same fiscal year, form, account and period the view shows, and the fiscal years download their export. The file is saved under the name the api gives it in its `Content-Disposition`, which an api of another origin exposes with `Access-Control-Expose-Headers`, or under the name of the report. The download is a request of `HttpClient`, so it carries what your interceptors add, like the tenant and the token of `@service-soft/ngx-auth`, and the file is held in memory until it is saved, which for the export with all documents of a year can be large. A download that fails says so.

# The routes of the api
The `BookkeepingService` sends these requests below the `baseUrl`, as the `BookkeepingController` of the bookkeeping plugin of zibri answers them. The dates of the models arrive as the strings of json, and the service answers them as `Date`, as the models declare them.

| Request | Answers | Used by | Permission in zibri |
|---|---|---|---|
| `GET /settings` | the `BookkeepingSettingsModel`, whose `currency` the amounts are in | every view | `bookkeeping.read` |
| `GET /accounts` | every `BookkeepingAccountModel`, by number | the journal, the entry form, the ledger, the fiscal years | `bookkeeping.read` |
| `GET /fiscal-years` | every `FiscalYearModel`, the earliest first | every view but the entry form | `bookkeeping.read` |
| `POST /fiscal-years` with a `NewFiscalYearModel` | the `FiscalYearModel` added | the fiscal years | `bookkeeping.manage` |
| `PATCH /fiscal-years/:id` with a `FiscalYearChangeModel` | the `FiscalYearModel` changed | the fiscal years | `bookkeeping.manage` |
| `GET /fiscal-years/:id/statement-forms` | the `BookkeepingStatementFormChoicesModel`: the forms of both statements, and the one that applies to each | the statements | `bookkeeping.read` |
| `GET /fiscal-years/:id/closing-proposals` | every `BookkeepingClosingProposalModel` | the fiscal years | `bookkeeping.close-fiscal-year` |
| `POST /fiscal-years/:id/closing` with a `FiscalYearClosingModel` | the `FiscalYearClosingResultModel` | the fiscal years | `bookkeeping.close-fiscal-year` |
| `POST /fiscal-years/:id/reopening` with a `FiscalYearReopeningModel` | the `FiscalYearReopeningResultModel`, with a second factor | the fiscal years | `bookkeeping.reopen-fiscal-year` |
| `GET /fiscal-years/:id/export?documents` | the zip archive, `BookkeepingExportOptionsModel` as its query | the fiscal years | `bookkeeping.export` |
| `GET /entries?page&limit&fiscalYearId&from&until&accountId` | the `JournalEntryPageModel`: a page of `JournalEntryDetailsModel`s, by posting day and number, each with its `reversedByEntryId`, and the `debit` and `credit` of all entries that match, `JournalEntryQueryModel` as its query | the journal | `bookkeeping.read` |
| `POST /entries` with a `NewJournalEntryModel` | the `JournalEntryDetailsModel` posted | the entry form, the fiscal years | `bookkeeping.post` |
| `POST /entries/:id/reversal` with a `JournalEntryReversalModel` | the `JournalEntryDetailsModel` of the reversal | the journal | `bookkeeping.post` |
| `GET /reports/journal.pdf?from&until` | the journal of the period as a pdf | the journal | `bookkeeping.read` |
| `GET /reports/ledger?accountId&from&until` | the `BookkeepingLedgerReportModel` | the ledger | `bookkeeping.read` |
| `GET /reports/trial-balance?fiscalYearId&until` | the `BookkeepingTrialBalanceModel` | the trial balance | `bookkeeping.read` |
| `GET /reports/balance-sheet?fiscalYearId&form` | the `BookkeepingStatementModel` | the balance sheet | `bookkeeping.read` |
| `GET /reports/income-statement?fiscalYearId&form` | the `BookkeepingStatementModel` | the income statement | `bookkeeping.read` |
| `GET /reports/<report>.pdf` | each report above as a pdf, with the same query | the view of the report | `bookkeeping.read` |
| `GET /expenses?page&limit&search` | a `PaginationResult` of `ExpenseModel`s, the latest document first, `ExpenseQueryModel` as its query | the expenses | `bookkeeping.read` |
| `POST /expenses` with an `ExpenseDataModel` | the `ExpenseModel` of the draft | the expenses | `bookkeeping.expenses.manage` |
| `PUT /expenses/:id` with an `ExpenseDataModel` | the `ExpenseModel` of the draft changed | the expenses | `bookkeeping.expenses.manage` |
| `DELETE /expenses/:id` | nothing | the expenses | `bookkeeping.expenses.manage` |
| `POST /expenses/:id/recording` | the `ExpenseModel` recorded and posted | the expenses | `bookkeeping.expenses.manage` |
| `POST /expenses/:id/correction` with an `ExpenseDataModel` | the `ExpenseModel` of the correction | the expenses | `bookkeeping.expenses.manage` |
| `POST /expense-receipts` with the `file` as `multipart/form-data` | the `ExpenseReceiptModel` archived | the expenses | `bookkeeping.expenses.manage` |
| `GET /expense-receipts/:id/file` | the file of the receipt, since zibri 3.4 | the expenses | `bookkeeping.read` |

Days in a query are written as `2026-03-31`, and in a body as their midnight UTC. A page of `GET /entries` holds at most 100 entries, so keep `pageSize` at 100 or below. Change the paths with `paths` of the config. Every route answers the books of the active tenant, which the `authInterceptor` of ngx-auth sends. `lastPosting` of the service changes with every entry the app posts, reverses, closes or reopens a fiscal year with, and with every expense it records or corrects, which posts as well; the journal and the closing load again after each. It is a `BookkeepingPosting`: the `JournalEntryDetailsModel` posted, or the `ExpenseModel` whose entry is its `postedEntryId`.

# Configuration
`provideBookkeepingConfig` sets the `baseUrl` and the defaults of the views, for the whole app, or for a part of it when you add it to the providers of a component or route. Values you leave out keep the ones of the parent, single paths, labels and dialog texts included:

| Option | Default |
|---|---|
| `baseUrl` | required — the url of the bookkeeping routes of your api |
| `paths` | the paths of the table above, like `{ entries: 'entries', statementForms: 'statement-forms', journal: 'reports/journal' }` |
| `pageSize` | `20` — how many entries a page of the journal and expenses a page of the expenses have, at most 100 |
| `dateFormat` | `{ year: 'numeric', month: '2-digit', day: '2-digit' }` — the days of the books, as the options of `Intl.DateTimeFormat` in the `LOCALE_ID`; replaced as a whole |
| `headingLevel` | `2` — the level of the headings inside the views; their sections are headed one level below |
| `sizeClasses` | `MICRO`, `SMALL`, `MEDIUM` and `LARGE`, the classes of § 267 and § 267a HGB — what a company can have been before its first fiscal year, by the value the api takes; replaced as a whole |
| `conformances` | `{}` — what the conformances of your api are called, by name, like `{ 'ug-legal-reserve': 'Legal reserve of a UG' }` |
| `canReopen` | `false` — the default of `canReopen` of the fiscal years |
| `canManageExpenses` | `false` — the default of `canManage` of the expenses |
| `labels` | the English texts of the views, by view: `common`, `journal`, `entryForm`, `ledger`, `trialBalance`, `statements`, `fiscalYears` and `expenses` |
| `postProposalConfirmDialogData`, `closeConfirmDialogData`, `recordExpenseConfirmDialogData`, `deleteExpenseConfirmDialogData` | the title, text and buttons of the questions before posting a proposed entry, closing a fiscal year, recording an expense and deleting a draft |

## Translating
The default texts are `$localize` with an id of their own, like `@@ngx-bookkeeping.api.journal.reverse`, so `ng extract-i18n` puts them into the messages of your app, and you translate them like its own texts. The library needs `@angular/localize` for that, `ng add @angular/localize`, also in an app of one language. A build with `localize` fills the texts in, so no part of `@angular/localize` reaches the browser. The defaults are made once the config is injected, so translations an app loads at runtime with `loadTranslations` apply as well. A text of `provideBookkeepingConfig` replaces the default in every language. So translate a default in your messages, and change it in the config only to say something else.

German ships with the library: `locale/messages.de.xlf` of the package is an XLIFF 1.2 file with a German target for each of its texts, and its `package.json` names it in `"translations": { "de": "./locale/messages.de.xlf" }`. A merge of the translations of an app's dependencies reads that field and fills these targets into the German messages of the app, so German needs no translation of your own. The labels of the positions of a statement, the names of its forms, and the names of the accounts are data of your api, in the language it answers in.

# License
MIT.
