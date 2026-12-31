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
- [The warnings](#the-warnings)
- [The overview](#the-overview)
- [The VAT](#the-vat)
  - [The open questions](#the-open-questions)
  - [The input tax to correct](#the-input-tax-to-correct)
  - [Which cancelled invoice a draft replaces](#which-cancelled-invoice-a-draft-replaces)
- [What is due during the year](#what-is-due-during-the-year)
- [The entry form](#the-entry-form)
- [The ledger](#the-ledger)
- [The trial balance](#the-trial-balance)
- [The balance sheet and the income statement](#the-balance-sheet-and-the-income-statement)
- [The fiscal years](#the-fiscal-years)
  - [The posting rules](#the-posting-rules)
- [The annual statements](#the-annual-statements)
- [The annual statement](#the-annual-statement)
  - [The checks of the app](#the-checks-of-the-app)
  - [Obligations](#obligations)
    - [Actions](#actions)
- [The expenses](#the-expenses)
  - [The items of an expense](#the-items-of-an-expense)
  - [An expense in another currency](#an-expense-in-another-currency)
  - [What an item is for the VAT](#what-an-item-is-for-the-vat)
  - [The expenses of a supplier](#the-expenses-of-a-supplier)
  - [The suppliers of your app](#the-suppliers-of-your-app)
- [The fixed assets](#the-fixed-assets)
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
Angular 22 with `@angular/localize`, which [translates the texts](#translating), `@angular/aria`, which the account inputs are built on, and `@angular/router`, which the annual statements link with, and Tailwind CSS 4. The models come from [zibri-contract](https://www.npmjs.com/package/zibri-contract) 3.5 or later. [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) renders what the conformances of the api ask of a fiscal year from the forms the api sends, like the average number of employees of a corporation.

```sh
npm install @service-soft/ngx-bookkeeping @service-soft/ngx-entity @service-soft/ngx-error-handling @service-soft/ui @angular/aria zibri-contract
ng add @angular/localize
```

# Setup
Your Tailwind generates the css. Add the packages to your global stylesheet:

```css
@import "tailwindcss";
@import "@service-soft/ui";
@import "@service-soft/ngx-entity";
@import "@service-soft/ngx-error-handling";
@import "@service-soft/ngx-bookkeeping";
```

Give it the url of the bookkeeping routes of your api, and `HttpClient`, which it sends the requests with:

```ts
// app.config.ts
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { provideBookkeepingEntityDefinitions } from '@service-soft/ngx-bookkeeping/fiscal-years';

export const appConfig: ApplicationConfig = {
    providers: [
        provideHttpClient(),
        provideRouter(routes, withComponentInputBinding()),
        provideBookkeepingConfig({ baseUrl: 'https://api.example.com/bookkeeping' }),
        provideBookkeepingEntityDefinitions()
    ]
};
```

`provideBookkeepingEntityDefinitions` gives the forms the api serves the fields of this library they name, like the [journal entry or the account a value of a fiscal year names](#the-fiscal-years). It adds them to the `provideEntityDefinitions` of [ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) of your app, so add it to the providers of the app, where `provideEntityDefinitionCheck` sees them at startup, even where the config of the books is on a route.

```ts
// app.routes.ts
export const routes: Routes = [
    {
        path: 'bookkeeping/journal',
        title: 'Journal',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/journal')).JournalComponent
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
    },
    {
        path: 'bookkeeping/annual-statements',
        title: 'Annual statements',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/annual-statements')).AnnualStatementsComponent
    },
    {
        // the fiscal year of the route, which withComponentInputBinding binds to fiscalYearId
        path: 'bookkeeping/annual-statements/:fiscalYearId',
        title: 'Annual statement',
        loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/annual-statement')).AnnualStatementComponent
    }
];
```

The table of the annual statements links to the page of a fiscal year by the `fiscalYearLink` you give it, see [the annual statements](#the-annual-statements). A view routed to directly gets no other inputs than the ones of its route, so set `canManage` and the others in the template of a page of your own, or with the config.

Every view is an entry point of its own, so each page loads only its own code. They read the `BookkeepingService` and the config of `@service-soft/ngx-bookkeeping/api`. The headline of each page is yours, like the `title` of its route; the headings inside the views start at the `headingLevel` of the config, `2` by default.

# Days and amounts
The books are kept by days, which the api holds as their midnight UTC: the start of a fiscal year, or the posting day of an entry. The date inputs of ui hold the midnight of a day in the time zone of the browser, so the views send the same day the user chose wherever the browser is, and show the days of the api as they are. They are written with `Intl` in the `LOCALE_ID` of your app, like the date inputs write them, `12/31/2026` in `en-US` or `31.12.2026` in `de`, so a day reads the same in a list as in an input; `dateFormat` of the config changes the options. `BookkeepingDayUtilities` of the api entry point converts both ways for code of your own.

Amounts are the decimal strings of the api, like `'1190'` or `'-350.5'`. The views write them with `Intl` in the `LOCALE_ID` of your app, in the currency of the settings of the books (`GET /settings`), with its minor units, like `€1,190.00` in `en-US` or `1.190,00 €` in `de`. `BookkeepingAmountUtilities` has the same for your own code. A balance is never added up in the browser: each is the one the api answers.

# The journal
```html
<ngx-journal />
<ngx-journal canPost />
```

The entries of a period, by posting day and number, 20 to a page. Each shows its number, its text, its posting day, the day and number of its document, and its lines with their accounts and amounts. The period is the fiscal year of today at first, or the calendar year of today while no fiscal year holds it, and the user changes it to any days, also across fiscal years; while it is empty, every entry shows, and with only its start, every entry from that day on. An account narrows it to the entries that book on it. There is no choice of the fiscal year: the api filters by the days, `GET /entries?from&until`, and pages them, so the browser loads one page at a time however many entries there are, and a filter starts over on the first page. Below the journal are the debits and the credits of every entry that matches, as the api adds them up, with an account of only its lines on that account. The journal of the period downloads as the pdf of `GET /reports/journal.pdf`, once the period has both of its days.

A reversal says that it is one, and a reversed entry, which the api names by its `reversedByEntryId`, that it is reversed; both say by which entry when that is on the page. With `canPost`, like with `bookkeeping.post`, the others have a button that reverses them: a form of [ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) in a dialog asks for the day of the reversal, today at first, and its reason, its text, and reverses the entry once the user confirms with both. A refusal of the api, like for a day of a closed fiscal year, goes to the `ErrorHandler` of the app while the dialog stays open. The journal then loads again, says that the entry was reversed and by which, and shows the reversal next to it.

With `canPost`, a "New entry" button next to the filters also opens [the entry form](#the-entry-form) in a dialog, whose code loads only then. It shows also while the books have no fiscal year: whether an entry can be posted is the api's to decide, which may add the fiscal year of its day by itself. The dialog closes once the entry is posted, and the journal loads again and says so. Its default is `canPostEntries` of the config, `false`.

While the api keeps the receipts of entries, each entry lists its own, which download. With `canPost`, a receipt is added to any entry, also of a closed fiscal year, as a document can come later. It is removed again after a question, unless the fiscal year was closed with it. The entry of goods sold abroad without VAT, a kind with `needsDeliveryProof` of `GET /vat-uncharged-kinds`, has an "Add proof of delivery" button while no receipt proves that the goods arrived or left. Each of its receipts can also be made that proof, and shows a badge once it is.

# The warnings
```html
<ngx-bookkeeping-warnings />
```

What the conformances of the fiscal year the current day falls in warn of, like the revenue of a small business of § 19 UStG nearing or exceeding its limit, in one callout below the heading of `warnings` of provideBookkeepingConfig, each warning in the language of the request as the api answers it. Nothing shows while there are none, nor any box. It is its own entry, `@service-soft/ngx-bookkeeping/warnings`, so an app puts it wherever it wants it seen, like above the journal and on a dashboard, without loading the journal. It asks `GET /warnings` of zibri 3.5, which the api turns on with `warningsRoute` of its bookkeeping controller; `findWarnings` of BookkeepingService loads them, and `warnings` of the paths names its path.

# The overview
```html
<ngx-bookkeeping-overview />
```

The revenue, the expenses and the result of a fiscal year, the one of today at first, as metrics, with the result of the month of today while it is one of the fiscal year, and the revenue and the expenses of each month as a bar chart, which shows its values as a table as well. The user chooses another fiscal year. It is its own entry, `@service-soft/ngx-bookkeeping/overview`, for a dashboard. It asks `GET /reports/monthly-results` of zibri 3.5, which the api turns on with `monthlyResultsRoute` of its bookkeeping controller; `resolveMonthlyResults` of BookkeepingService loads them, and `monthlyResults` of the paths names its path. Its texts are `overview` of provideBookkeepingConfig, and the chart takes its colors from the palette of `provideChartConfig` of `@service-soft/ui/chart`.

# The VAT
```html
<ngx-vat-method canManage />
```

When the books owe the VAT, by invoices or by payments, or that the company charges none, like a small business of § 19 UStG, each from its first day on. By it, the api works out which month the VAT of each invoice and expense belongs to. With `canManage`, a button chooses the method or changes it, in a dialog that shows what it does before it is saved: the VAT of each month, how many entries it works out and corrects, how many invoices state their VAT wrongly then, and how many questions are left. Where the books have invoices from before the first day, it asks how their VAT was owed. It is its own entry, `@service-soft/ngx-bookkeeping/vat-method`.

The dialog offers the changes the api answers `GET /settings/vat-method-offers` with, each with its reason, how long the company is bound to it, and the text to write to the tax office where one is needed, which a button copies. A change the law asks for, like that of a small business whose revenue exceeded its limit, shows above the button until it is made. "Something else" takes any method and first day. A company that charges VAT from the payment on that exceeded its limit owes none on what came in before it that day: where the books don't say in which order the payments of that day came in, like one by bank and one in cash, the dialog lists them and asks it for each.

It asks `POST /settings/vat-method-preview` of zibri 3.5 and saves with `PATCH /settings`. The api turns the VAT routes on with `vatRoutes` of its bookkeeping controller. Show it to a small business as well, which starts to charge VAT here: `findVatMethodOffers` of BookkeepingService answers nothing for books that have nothing to do with VAT.

## The open questions
```html
<ngx-vat-questions canAnswer canManageExpenses />
```

What the api needs to know before the VAT of each month is complete: the day the document of an expense was received, the days of what an expense pays for, whether something of a long period was supplied all the time, why the document of one states no VAT, or what the VAT of a supplier from abroad is, asked like in [its form](#what-an-item-is-for-the-vat), what was sold with each item of an invoice that charges no VAT and doesn't say so, how you know that a customer abroad is a business whose VAT ID isn't valid by the official check, the VAT ID a customer abroad tells later, which cancelled invoice another one replaces, and what an entry posted by hand means for the VAT. Each is answered right there, and gone once it is. The last one opens a dialog with the lines of the entry and what they mean for the VAT, as [the entry form](#the-entry-form) says it, whose code loads only then. VAT on an account the posting rules don't name, and VAT that waits for a payment of an invoice the books don't hold, is settled in the books, which the question says how, and is gone then. Exchange rates of a month that aren't published yet, which the VAT of an expense in another currency is converted at, are only named: the api loads them once they are. `canAnswer` lets the user answer what is about entries and invoices, `canManageExpenses` what is about expenses. Nothing shows while the books have no VAT method. The questions load again after every posting of the app, also after choosing the method. It is its own entry, `@service-soft/ngx-bookkeeping/vat-questions`.

An invoice that states VAT while the company charges none, or none while it does, has a button "Correct the invoice". Its dialog asks for the VAT of each item, or for a customer abroad what was sold with it, whether the customer pays the same total or the VAT on top of it, and the texts of the new invoice, and shows what it states as the api works it out. The total stays the same unless the user chooses otherwise, as the VAT is only on top where the customer agreed to that. Then the api cancels the invoice and issues one in place of it, which what was paid already counts for.

Something bought before the company changed whether it charges VAT, whose input tax has to be corrected, has a button that adds it to [the list below](#the-input-tax-to-correct), filled in with what the books know of it.

The texts of both are `vat` of provideBookkeepingConfig, those of the invoice `vatInvoiceCorrection`.

## The input tax to correct
```html
<ngx-input-tax-objects canManage />
```

What the company bought whose input tax may have to be corrected (Vorsteuerberichtigung, § 15a UStG), like a machine a small business bought before it charged VAT: how many, since when it is gone, until when its input tax is corrected, and what the books corrected so far. "What is corrected" in the menu of its dialog lists the correction of each year, posted or still to come. With `canManage`, the user adds to the list, says when something was sold, used up, given away or broke, also for some of several, and takes something off it; the api corrects what is posted after each. Nothing shows while the books have no VAT method.

It asks for `GET /input-tax-objects`, which an api answers with the `InputTaxObjectsController` of zibri 3.5. It is its own entry, `@service-soft/ngx-bookkeeping/input-tax-objects`, which exports the entity `InputTaxObject` and the `InputTaxObjectService` for a list of your own. Its texts are `inputTaxObjects` of provideBookkeepingConfig.

## Which cancelled invoice a draft replaces
```ts
import { InvoiceReplacement, InvoiceReplacementUtilities } from '@service-soft/ngx-bookkeeping/invoice-replacement';
import { formAction } from '@service-soft/ngx-entity/entity';

formAction<Invoice, InvoiceReplacement>({
    label: 'Issue',
    shown: invoice => invoice.replaceableInvoices.length > 0,
    form: {
        entity: () => InvoiceReplacement,
        values: invoice => ({ offeredNumbers: invoice.replaceableInvoices.map(({ number }) => number) })
    },
    run: async (invoice, replacement) => await this.issue(invoice, InvoiceReplacementUtilities.resolveNumbers(replacement))
});
```

An invoice issued in place of a cancelled one can owe its VAT in the month of the cancellation, so the api refuses to issue a draft that may replace one until it says so. `InvoiceReplacement` is the form that asks it, for the invoices of your app: one of the cancelled invoices offered, none, or several whose numbers the user names. Open it with `offeredNumbers`, the invoices `GET /invoices/:id/replaceable-invoices` of zibri 3.5 answers, and send what `resolveNumbers` makes of it as `replacedInvoiceNumbers` of the draft before you issue it. It is its own entry, `@service-soft/ngx-bookkeeping/invoice-replacement`.

## What was sold with an item of an invoice
```ts
import { inject } from '@angular/core';
import { VatSaleFieldData } from '@service-soft/ngx-bookkeeping/vat-sale';
import { Property } from '@service-soft/ngx-entity/entity';

export class InvoiceItem {
    @Property.custom({
        displayName: 'VAT',
        component: async () => (await import('@service-soft/ngx-bookkeeping/vat-sale')).VatSaleFieldComponent,
        data: { findCustomer: async recipientId => await inject(CustomerService).resolveById(recipientId) } satisfies VatSaleFieldData
    })
    vat!: VatModel;
}

export class Invoice {
    // as rows, so that the field knows the invoice the item is in
    @Property.array({ displayName: 'Items', items: { type: 'object', cls: () => InvoiceItem, displayStyle: 'rows', divided: true } })
    items!: InvoiceItem[];
}
```

Nobody picks a VAT category for an item: the field asks what was sold, like a service or goods, as the api asks it for the country of the customer, whether it is a business, its VAT ID and the day of the work, and takes the VAT and its reason from the answer. It starts with the likely one, and asks again when the customer or the day changes, where an answer the user chose stays as long as it is offered. Where several VAT rates apply, it asks for the rate as well. An issued invoice only shows what it says. For books that don't ask, nothing shows and the item keeps its VAT, so give it a default.

The field reads the invoice by the names of `VatSaleInvoice`: `customerAddressData`, `performanceDate` and `performancePeriod`, or `startsOn` of a recurring invoice. A draft without an address yet names its customer by `recipientId`, which `findCustomer` finds. It asks `GET /vat-sale-question` of zibri 3.5, which needs the permission to read the books: for a user without it, nothing shows, and the api refuses to issue an invoice that lacks the answer. It is its own entry, `@service-soft/ngx-bookkeeping/vat-sale`.

## The VAT ID of a customer
```ts
@Property.custom({
    displayName: 'VAT ID',
    component: async () => (await import('@service-soft/ngx-bookkeeping/vat-number')).VatNumberFieldComponent,
    required: false
})
vatNumber?: string | null;
```

A field for the VAT ID of a customer of your app. Once the user entered it, the api checks it at the office that knows it, and the field says whether it is valid and registered with the name of the customer. For one that isn't, the user corrects it or says why the customer is a business all the same, which counts for every invoice of the customer. It never keeps the customer from being saved. The field reads the customer by the names of `VatNumberCustomer`: `companyName`, `street`, `number`, `postcode` and `city`, and asks nothing without a name and a city. It says nothing where the api checks no VAT IDs, like for a small business, or not this one, like one of its own country.

It asks `POST /vat-number-checks` of zibri 3.5, which needs the permission to post: for a user without it, the field is only a text. It is its own entry, `@service-soft/ngx-bookkeeping/vat-number`.

# What is due during the year
```html
<ngx-period-obligations conformance="ustg" heading="VAT returns" canManage />
```

What the conformances of the api ask of a part of a fiscal year, like the advance return of the VAT of a month, of every fiscal year, also while it is open. What can be done now shows first, the earliest deadline on top and one whose deadline has passed marked as overdue. Below, it says what comes next, and folds what is done. The api names no conformance the library knows: those of `conformance` show, or those of every one without it. Nothing shows while the api asks for none.

Each shows its `title`, its `description`, its deadline and the `amount` to pay or to get back. Where the api grants the user `fulfill` on it, it is marked as done on a day with the amount filed, which the books fill in; an amount that isn't theirs is kept and said so. "Fill in" opens the guide of the annual statement, see [obligations](#obligations). One that needs values of the fiscal year first, `needsFiscalYearValues`, has a button that opens [the dialog of the fiscal year](#the-fiscal-years) with `canManage`, whose default is `canManageFiscalYears` of the config.

It is its own entry, `@service-soft/ngx-bookkeeping/period-obligations`. It asks `GET /obligations`, which zibri answers them with from 3.5 on. The `heading` and the `headingLevel` are inputs, and its texts are `obligations` of provideBookkeepingConfig.

# The entry form
```typescript
import { JournalEntry, JournalEntryService } from '@service-soft/ngx-bookkeeping/journal-entry-form';
import { EntityDialogService } from '@service-soft/ngx-entity/dialog';

const posted: JournalEntry | undefined = await inject(EntityDialogService).create(inject(JournalEntryService), {
    title: 'New entry',
    saveLabel: 'Post entry',
    confirm: { title: 'Post this entry?' },
    // the currency of the books, which the amounts are in
    values: { currency: 'EUR' }
});
```

`JournalEntry` is the entry as [ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) renders its form, and `JournalEntryService` the EntityService that posts it, `POST /entries`, whose `create` resolves with the entry posted, its `sequence` included. It isn't provided in the root: a component of yours that posts with it adds it to its `providers`. The journal opens it like this with `canPost`, after "Post this entry?", the title, paragraphs and color of `postEntryConfirmDialogData` of the config, whose button is "Post entry", `post` of the entry form labels. Its texts are the ones of provideBookkeepingConfig.

It posts an entry: the days of its document and of its posting, today at first, the number of its document, which is optional, its text, and two or more lines, each a row of an open account, searched by number and name, and a debit or a credit in steps of the minor unit of its currency, with the button that removes it. Lines are added below them. The debits, the credits and their difference show while the user types, added up in minor units, so `0.1` and `0.2` are `0.30`.

In books with a VAT method, the form says what the lines mean for the VAT, as the api works it out, like "19 % VAT on €1,000.00: €190.00. Counts in March 2026.". It asks only for what they leave open: the day a document of another month was received, when the entry deducts its VAT, and why VAT is taken back, when no account says whether the price changed or the invoice won't be paid. Lines that don't add up to an answer say what is wrong, and the entry isn't posted until they do:

- Revenue without its VAT: a button splits it off, so `1190` on 8400 becomes `1000` there and `190` on 1776, or adds it when the entry is short of just that.
- VAT that isn't its rate of the revenue: the message names both amounts.
- VAT on the account of what is owed while it still waits for the customer to pay, or the other way round: a button moves it.
- By payments, money a customer paid: matching the bank transaction with the invoice works out its VAT instead.

VAT the company owes itself, like for a service from another EU country, is read the same way from the accounts `GET /vat-purchase-accounts` names, and so are its input tax and import VAT: "You owe 19 % VAT on €100.00 yourself: €19.00.", with what decides its month as the api words it. An account that holds the VAT of several kinds of purchases asks "What was bought", a select with the answers of the api. The month of such VAT depends on when the work was done, so "Done from" is required, unless the entry takes VAT back, as a credit note counts in the month of the document. A posted entry without those days asks for the day the VAT counts on. Input tax that no line owes the VAT of says so.

An entry that pays or owes something bought without booking its VAT asks what its VAT is, by the accounts of `GET /vat-payment-accounts`: a select with the question of the api, the account it is about and the answers, such as that no VAT applies, which posts it with a record of `NO_EFFECT`. An answer whose purchase needs an expense says what to do instead, and keeps the entry from being posted. The answer is asked for again once something else is bought, and not at all once the lines hold the VAT, nor for opening balances: an entry of the first day of the books against the equity.

Something sold is asked about the same way where it is on an account the posting rules name for no VAT rate, like a machine sold used. That it is exempt from VAT posts the entry with a record of `EXEMPT` and its amount. That VAT applies says to add a line for it, and keeps the entry from being posted until there is one. Once the entry sells something, a cost beside it is asked about as something bought, like the fee a platform kept of the price.

Something sold without VAT that isn't exempt, like a service for a business abroad, is read from the `saleKind` of its revenue account in the posting rules: "€1,000.00 sold without VAT: A service for a business in another EU country. Counts in March 2026.". It counts in the month of the work. One paid in an earlier month shows no month, as the law of the api decides it. An account for several kinds, or for none, leaves open what was sold, which the user then describes with the answers of `GET /vat-uncharged-kinds`. Where the `vatNumberRule` of a kind says that it depends on the VAT ID of the customer, the form asks for it: goods need it, and a service may lack it, which stays an open question until the customer tells it.

Something exempt from VAT offers what a return states apart, the answers of `GET /vat-stated-kinds`, like the rent of a building. It may stay empty. Something sold with VAT offers them once the user describes it, like a digital service for a private customer in another EU country.

For anything else, "Something else applies" lets the user describe it as `vatRecords`, which start with what the lines say. The account of a record is one of the posting rules that fits its kind, its rate and when it counts, and the form says when they name none. Where the company started to charge VAT, a checkbox says that a customer paid before that for work done since, whose VAT a return states apart. The form says all of this only when it is opened with `vatBooks`, as the journal does:

```ts
const service: JournalEntryService = inject(JournalEntryService);

// the values of the EntityDialogService above
const values: Partial<JournalEntry> = { currency: 'EUR', vatBooks: await service.resolveVatBooks() };
```

The browser submits the form only once it is valid: a line without an amount or with both says so at its debit, and an entry whose sides differ is refused with "The debits and the credits differ by €200.00. An entry is posted once both are equal.", the `@ValidateCustom` rule of `JournalEntry`, which the form shows below its fields and gives the focus to, so an unbalanced entry is never sent. A refusal of the api, like for a day in a closed fiscal year, goes to the `ErrorHandler` of the app, and the dialog stays open with what the user typed.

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

A statement of a fiscal year: its positions in their order, each indented by its depth and the ones with positions below them in bold, with the amount of the year and the one of the year before, the accounts reported in it below it, and below the result of the year. A position shows and hides what is below it on its button, shown at first while its amount isn't 0 (`ui-tree-table`). The column of a balance sheet is headed by its day, the one of an income statement by its fiscal year. A badge says whether the statement is final, as its fiscal year is closed and the statement the one archived then, or preliminary.

Accounts with a balance but no position in the statement show in a warning below it, each with its amount, as their balance is in none of the positions.

The forms a statement can be shown in are the api's, `GET /fiscal-years/:id/statement-forms`, with their names in the language of the request. The statement shows the one that applies to the fiscal year, like the shortened form of a micro corporation, and a select offers the others where there are any, the applying one marked as "(the form of the fiscal year)". A form chosen stays until another fiscal year is chosen.

`<ngx-statement type="BALANCE_SHEET" />` of `@service-soft/ngx-bookkeeping/statement` is the same, by its type. With `fixedFiscalYearId`, it shows that fiscal year, without a select of its own, like in the annual statement.

# The fiscal years
```html
<ngx-fiscal-years />
<ngx-fiscal-years canManage />
```

The fiscal years of the books in an `ngx-entity-table` of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity), the latest first, each with what it is called, its days and whether it is open or closed. While the books have no fiscal year, it says so. `FiscalYear` is their entity class and `FiscalYearService` the `EntityService` that reads all of them at once, `paged = false`, and deletes one, so an app lists them its own way with them. The service isn't provided in the root: add it to the `providers` of your component, below the config of the books it lists.

With `canManage`, like with `bookkeeping.manage`, the button "Add a fiscal year" opens a dialog that adds one with everything it needs in three steps, as the api proposes it for what the user entered, `POST /fiscal-years/proposal`, asked again after a step that changed it:

1. **Period**: the first fiscal year starts on the day the user gives, every later one the day after the last; the user gives its end, at most 12 months after its start, § 240 (2) HGB.
2. **Company & tax**: the conformances of the legal form, shown, and those the year can choose beside them, like a small business of § 19 UStG, a checkbox each, named by `conformances` of the config. Below, the average number of employees and what the company was before the first fiscal year, each only where the api requires it, without a value naming a journal entry, which it neither sends nor requires, as a new year has none, and the note below the balance sheet, prefilled as the api proposes it: the one of the year before, else the usual note of a micro corporation, which the user checks.
3. **Posting rules**: the [posting rules](#the-posting-rules), proposed from the latest fiscal year and the chart of accounts of the api, of which only those that apply show, like no output tax of a small business.

What the api requires is required: a field it needs on its own natively, one of several, like founded or a size class before, before the request is sent. What the api says to know before, like that the E-Bilanz of the year can't be prepared in the app and is marked as filed elsewhere, shows above. Everything is sent with one `POST /fiscal-years` after the last step, and a refusal of the api goes to the `ErrorHandler` of the app while the dialog stays open. The table then loads them again, with the new one.

The latest fiscal year has a button "Delete" while nothing is in it, no entry and never closed, like one added with the wrong end. It asks first, `deleteFiscalYearConfirmDialogData` of the config, deletes it with `DELETE /fiscal-years/:id`, which needs `fiscalYearDeletionRoute` of the `BookkeepingController` of the api. A refusal of the api, like for an entry posted into it meanwhile, goes to the `ErrorHandler` of the app, like every error of ngx-entity, and the question stays open.

With `canManage`, each open fiscal year has "Edit", which opens a dialog with one form of [ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) on two tabs. "For the statements" has what the conformances of the api ask of the year, like the average number of employees of a corporation and, for the first fiscal year of the books, what the company was before it, in a group "What the rules ask for" with a group of each conformance inside, named by `conformances` of the config, and the note below the balance sheet. "Posting rules" has its [posting rules](#the-posting-rules), those of its latest rule set (`GET /posting-rule-sets?fiscalYearId`). What the api requires of the year is required, and only the rules that apply to it show, as `POST /fiscal-years/:id/requirements` answers them. Its `conformanceForms` are the forms of the conformances, with their texts in the language of the api, which ngx-entity renders, so a conformance of your own api shows without anything here, and a value naming a journal entry is a searchable select of the entries of the year, by their number, posting day and text, with [`provideBookkeepingEntityDefinitions`](#setup), also in the rows of a list like the claims the shareholders waived, which the details of the year show by the same text, with an item for each value of each row, like `Claims the shareholders waived · 1 · Worth of the claim`; a value naming an account, like that of a provision, is a searchable select of the open accounts, only of those the api offers for it; the values are sent as `conformanceValues` of the fiscal year. While that fails, every rule shows and the values of the conformances don't. "Save" saves what changed of the details (`PATCH /fiscal-years/:id`) and then of the rules (`PUT /posting-rule-sets/:id`), or adds them as its first rule set while it has none (`POST /posting-rule-sets`). The dialog closes once everything is saved, after which the table loads them again, and stays open while the api refuses either: the problems of a field show at it, any other refusal goes to the `ErrorHandler` of the app. Its default is `canManageFiscalYears` of the config, `false`.

The end of the year is on the first tab as well. While no fiscal year follows it, the user moves it, earlier for a short fiscal year (Rumpfgeschäftsjahr), on or after the day of its latest entry, or later, up to the most months the api allows. The dialog then asks `POST /fiscal-years/:id/requirements` again with the `end`, so the form asks for what the year needs with it, like a corporation saying why it may change its fiscal year, § 7 (4) KStG, and what the api says about it shows above the form. "Save" sends the `end` with the details, `PATCH /fiscal-years/:id`; both need zibri 3.5. Once another fiscal year follows, the end only shows.

## The posting rules
`PostingRules` of `@service-soft/ngx-bookkeeping/fiscal-years` is the class of the posting rules of a fiscal year for ngx-entity, the `PostingRulesModel` of zibri-contract: the accounts the automatic postings of invoices, write-offs, expenses, bank matches and fixed assets are posted on, on a tab "Posting rules". The dialogs of the fiscal years show it, with the accounts the conformances ask for added by `FiscalYearFormUtilities.resolvePostingRulesClass`, and the annual statement shows the rules read-only. Its properties read what the api answers from the `FiscalYearFormService` the form is in, which a view of your own provides and sets `answer` of: only the rules of `postingRuleFields` show, and a rule the `requirements` name on their own is required. It has a select of an open account for the receivables and the payables, and lists of rules the user adds to and removes from, each a row of its fields: the revenue and the purchases of self-billed invoices by VAT category of EN 16931 and rate, the output tax, the input tax and the payment differences by rate, the accounts of the fixed assets of some asset accounts, like buildings or vehicles, where one left empty is that of every fixed asset, and the account of each bank account. A revenue account of a category without VAT can be only for one kind of what is sold, `saleKind`, like services for businesses in other EU countries, where the api answers kinds for the category with `GET /vat-uncharged-kinds`. Books with VAT also name, by rate, where output tax waits until it is owed and input tax until it is deducted, both optional, and the accounts VAT is settled with the tax office on. Each account the conformances ask for, like the legal reserve of a UG and the allocation to it, is a select of an open account in a group "Accounts the rules ask for", with a group of each conformance inside, which writes it into `conformanceAccounts`; a list of accounts a conformance asks for, an array in its form like the expenses that are not deductible of the corporate income tax, is a multi select, and one whose rows say more of each account, like the pension commitment it pays, a list of rows with a select of the account in `accountId` and the other fields of the row. The bank accounts are your app's, from `resolveBankAccounts` of the config, which runs in the injection context of the view, so it can inject a service:

```ts
provideBookkeepingConfig({
    baseUrl: 'https://api.example.com/bookkeeping',
    resolveBankAccounts: async () => (await inject(BankService).resolveAccounts())
        .map(account => ({ id: account.id, label: `${account.name} (${account.iban})` }))
})
```

Without it, the bank accounts don't show. A rule is offered only while a bank account is left without one, and while it answers none, the info button of the list says so with `noBankAccounts` of the labels.

# The annual statements
```html
<ngx-annual-statements [fiscalYearLink]="getLink" />
<ngx-annual-statements [fiscalYearLink]="getLink" canManage />
```

```ts
getLink = (fiscalYear: FiscalYearModel): BookkeepingLink => ['/bookkeeping/annual-statements', fiscalYear.id];
```

The annual statements of the books in a `ui-local-table` of [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui), the latest first: every fiscal year whose annual statement was started, and every closed one, each with what it is called, which links to [its annual statement](#the-annual-statement), its days, how far its annual statement is, and the deadline of its next obligation. The routes are your app's: `fiscalYearLink` is required, and resolves the link of a fiscal year as `routerLink` takes it, a url or its commands, `BookkeepingLink` of `@service-soft/ngx-bookkeeping/api`.

Its status is "Open" while the fiscal year isn't closed, "Closed" while the api still asks something of it that isn't done, like filing its E-Bilanz, and "Done" once everything is. The table knows that from [the obligations](#obligations) of every closed fiscal year, which it loads with one request, `GET /obligations`; when it fails, they show as closed, without a deadline. An open fiscal year has no obligations yet, and so no deadline.

With `canManage`, like with `bookkeeping.manage`, a select above the table offers the open fiscal years whose annual statement isn't started, the earliest first, with the earliest that ended chosen. "Create annual statement" records that the annual statement of the one chosen was started, `POST /fiscal-years/:id/annual-statement`, which the api answers with `annualStatementStartRoute` of its `BookkeepingController`, and opens it. A refusal of the api goes to the `ErrorHandler` of the app. While no annual statement was started, it says so, with the same select. The fiscal years themselves are added in [the fiscal years](#the-fiscal-years). Its default is `canManageFiscalYears` of the config, `false`.

# The annual statement
```html
<ngx-annual-statement [fiscalYearId]="fiscalYearId" />
<ngx-annual-statement [fiscalYearId]="fiscalYearId" [backLink]="['/bookkeeping/annual-statements']" canReopen canPrepare canTransmit canManageEBilanz canFulfill />
```

The annual statement of the fiscal year of the required `fiscalYearId` (Jahresabschluss), like the one of the route, step by step, headed by the fiscal year, like "Annual statement 2025". With `backLink`, a link "All annual statements" above the heading leads back to [the table](#the-annual-statements), as `routerLink` takes it. When the books have no fiscal year of the id, it says so.

The steps are a `ui-stepper` of [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui) that isn't linear: it opens at the first step not done, the details of an open fiscal year, the obligations of a closed one while one is open, else after the last step, with a note that every step is done, and again so once `fiscalYearId` changes. The user goes to a step they reached by its name, back and forth, and on with the button below each step.

1. **Details**: the average number of employees of the fiscal year and the note below the balance sheet, and for the first fiscal year of the books what the company was before it, founded in it or of which size class, and below them the [posting rules](#the-posting-rules) of the fiscal year, those of its latest rule set, all read-only: [the fiscal years](#the-fiscal-years) change them while the year is open. Below them, [the checks of the app](#the-checks-of-the-app).
2. **Balance sheet & income statement**: both statements of the fiscal year, each in a tab, as [the statements](#the-balance-sheet-and-the-income-statement) show them, with the select of their form but none of the fiscal year.
3. **Closing**: the entries the conformances of the api propose before closing, like the legal reserve of a UG, each with who proposes it (`conformances` of the config names them), its day and its lines. Each is posted after the user confirms it. Then the user chooses the open equity account the result goes to, the one the api proposes at first (`GET /fiscal-years/:id/closing-result-account`: the one of the closing before, else the one of its chart of accounts), and closes the year with the button of the step, "Close fiscal year" (`submitLabel` of `ui-step`), after confirming that as well; the next fiscal year opens, and the stepper goes on to the obligations, or finishes without any. Both are sent from their question, which stays open while the api refuses, like while a proposal isn't posted, and its error goes to the `ErrorHandler` of the app; cancelling stays at the step. Before the last day of the fiscal year has passed, the step says from which day on it is closed instead, with no proposals and no button, as what falls into its last days, like the depreciation of its last month, isn't posted yet. Below, the export for a tax audit downloads the zip archive of the fiscal year, with its documents or without.
4. **Obligations**, for a fiscal year the api asks something of, see [obligations](#obligations), like filing its E-Bilanz. Before the year is closed, the step shows what it will ask once closed, `GET /fiscal-years/:id/obligations?expected=true` of zibri 3.5, read-only and with a note, and its button leads back to the closing; an api that can't tell them shows the step only once the year is closed.

**Reopening**, with `canReopen`, like with `bookkeeping.reopen-fiscal-year`: the closing of a closed fiscal year has a button that reopens it to correct its books. A dialog says what that does: the closing is reversed, and the opening balances of the next fiscal year, so the year can be posted to and closed again, and nothing is deleted, the entries of the closing and the statements archived at it are kept. The user gives the reason, which is required, up to 500 characters, and the text of the reversals. A fiscal year whose E-Bilanz is filed is only reopened to correct it: the dialog says so in a warning, and a checkbox that the reopening is to correct the filed E-Bilanz is required, which sends `forCorrection: true`. The api asks for a second factor, which the `authInterceptor` of [@service-soft/ngx-auth](https://www.npmjs.com/package/@service-soft/ngx-auth) asks the user for. Whether it is filed loads before the dialog opens, with a spinner in the button, and the dialog is a form of ngx-entity. A refusal of the api, like while the next fiscal year is closed and is reopened first, or while a transmission of its E-Bilanz runs or has a result that is not known, goes to the `ErrorHandler` of the app while the dialog stays open. Once reopened, the year shows as open, and its closing as above. Its default is `canReopen` of the config, `false`.

Whether its E-Bilanz is filed comes from a `FiscalYearFilingResolver` you provide where the annual statement shows, like the `EBilanzService`, which loads the E-Bilanz of the fiscal year when the dialog opens:

```ts
// app.routes.ts
import { EBilanzService, provideFiscalYearFilingResolver } from '@service-soft/ngx-bookkeeping/api';

{
    path: 'bookkeeping/annual-statements/:fiscalYearId',
    title: 'Annual statement',
    providers: [provideFiscalYearFilingResolver(EBilanzService)],
    loadComponent: async () => (await import('@service-soft/ngx-bookkeeping/annual-statement')).AnnualStatementComponent
}
```

Without one, the dialog doesn't know, and lets the user say whether the accounts of the year are filed already and the reopening is to correct them, which isn't required then. An app with accounts filed some other way provides a resolver of its own, any injectable with `resolveFiled(fiscalYearId)`.

## The checks of the app
What your app checks before closing, like whether every transaction of the bank is matched, goes into the first step as a template, which gets the fiscal year that shows:

```html
<ngx-annual-statement [fiscalYearId]="fiscalYearId">
    <ng-template ngxAnnualStatementChecks let-fiscalYear>
        <app-bank-matching-check [until]="fiscalYear.end" />
    </ng-template>
</ngx-annual-statement>
```

Import `AnnualStatementChecksDirective` of `@service-soft/ngx-bookkeeping/annual-statement` with the component; `fiscalYear` is typed as the `FiscalYearModel`. Without the template, the step has the details only.

## Obligations
Once a fiscal year is closed, the conformances of the api ask things of it, each with its deadline, `GET /fiscal-years/:id/obligations`, like filing its E-Bilanz or, for a corporation, adopting and disclosing its annual accounts. The last step lists every one of them by its `description`, whether it is open or done, its deadline and the day it was done. The library knows none of them by name: what shows is what the api answers.

One the api records as done by hand, `manual`, is marked as done on a day, today by default, `PUT …/obligations/:conformance/:name/fulfillment`, and as open again, `DELETE` of the same, where the api grants the user `fulfill` on it in its `grantedActions`, like with `bookkeeping.fulfill-obligations`. That needs nothing registered. The others are done by what fulfills them, and show here read-only, unless they have an action. A closed fiscal year the api asks nothing of has no such step.

Those of a part of the fiscal year, like the return of the VAT of a month, are folded below the others with how many are open, and are done here also while the fiscal year is open. [What is due during the year](#what-is-due-during-the-year) shows them for every fiscal year.

One whose forms are filled in by hand, `fillIn`, like a tax return in Mein ELSTER, has "Fill in" as well, while it is open and once it is done, where the api grants the user `fulfill`. It loads a guide, `GET …/obligations/:conformance/:name/fill-in` of zibri 3.5, with a spinner in the button, and opens it in a dialog headed by its title, like "Körperschaftsteuererklärung 2025"; a guide that couldn't be loaded goes to the `ErrorHandler` of the app. It shows the warning of the api, each form with its fields by line and Kennzahl, the value to enter with a button that copies it, and the values to compare at the end. Its forms, fields and checks are in the language of the forms, as the api answers them, its own texts are `fillIn` of provideBookkeepingConfig, and its code only loads once it opens. That needs nothing registered either: marking the obligation as done stays beside it. `resolveObligationFillIn` of BookkeepingService loads a guide, and `fillIn` of the paths names its path.

One the api writes as a file, to file it with another program, has a button for each format of its `exporters`, like "Download JSON (.json)", while it is open and its first day has come, where the api grants the user `fulfill`. It saves `GET …/obligations/:conformance/:name/export?exporter=` of zibri 3.5; a file that couldn't be loaded goes to the `ErrorHandler` of the app. The library names no format: which show is up to the api. Marking the obligation as done stays beside it, as a download records nothing. `resolveObligationExport` of BookkeepingService loads a file, `obligationExport` of the paths names its path, and `exportAs` of the labels `obligations` is the button.

### Actions
An obligation can have an action: a button that opens a dialog, in place of the day it was done on and of marking it, also for one recorded by hand. Once the dialog closes, however it closes, the obligations load again, so their status and the day each was done on are those of the api. Register one with `provideAnnualStatementObligationActions` of `@service-soft/ngx-bookkeeping/api`, by the `conformance` and the `name` the api gives the obligation:

```ts
// app.config.ts
import { provideAnnualStatementObligationActions } from '@service-soft/ngx-bookkeeping/api';

provideAnnualStatementObligationActions({
    conformance: 'hgb-corporation',
    name: 'disclosure',
    label: 'Disclose',
    doneLabel: 'Show disclosure',
    loadDialog: async () => (await import('./disclosure-dialog.component')).DisclosureDialogComponent,
    options: { size: 'lg', closeButton: true },
    heading: ({ fiscalYear }) => `Disclosure ${fiscalYear.start.getFullYear()}`
})
```

`label` is the button while the obligation is open, `doneLabel` the one once it is done; without it, a done obligation has no button. `loadDialog` loads the component, which only loads once the user opens it, and the `DialogService` of [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui) opens it with the `options` given, `md` by default, headed by what `heading` resolves from the dialog data, which names the dialog, with the close button of `closeButton` next to it. It gets an `AnnualStatementObligationDialogData` as `DIALOG_DATA`, the closed `fiscalYear` and the `obligation`. The button shows to every user: the dialog shows what the user may do in it, by the `grantedActions` of the obligation. Provide every action in one call, in the providers of the app.

An obligation with actions of its conformance on the api, like the E-Bilanz, needs an action, as nothing else here fulfills it. Provide every action in one call where the books are provided, like the route of the books: once that injector is created, `provideAnnualStatementObligationActions` asks the api of those books for them, `GET /obligation-kinds`, which the bookkeeping controller of zibri 3.5 answers with `obligationKindsRoute`, without a login. The `ErrorHandler` of the app gets each without an action, naming it, as it gets an api that couldn't be asked. While one still lacks its action, the annual statement says that it can't be done here.

The E-Bilanz has its action in an entry of its own, `resolveEBilanzObligationAction` of `@service-soft/ngx-bookkeeping/e-bilanz-action`, with the texts of `provideEBilanzConfig`:

```ts
// app.config.ts
import { provideAnnualStatementObligationActions } from '@service-soft/ngx-bookkeeping/api';
import { resolveEBilanzObligationAction } from '@service-soft/ngx-bookkeeping/e-bilanz-action';

provideAnnualStatementObligationActions(resolveEBilanzObligationAction)
```

The obligation `e-bilanz` of the conformance `e-bilanz`, which the api of the E-Bilanz declares and fulfills once it is filed, then has "File", and "Show E-Bilanz" once it is done. It opens [the E-Bilanz](#the-e-bilanz) of the fiscal year in a dialog, `EBilanzDialogComponent` of `@service-soft/ngx-bookkeeping/e-bilanz`, with its status, its deadline, its steps and its records, as the `grantedActions` of the obligation allow. Its code only loads once it opens. It closes by itself once the E-Bilanz becomes filed in it, and with its button "Close".

#### The disclosure to the company register
The disclosure of the annual accounts of a German corporation, the obligation `disclosure` of the conformance `hgb-corporation`, has its action in `resolveHgbDisclosureObligationAction` of `@service-soft/ngx-bookkeeping/hgb-disclosure-action`, with the texts `hgbDisclosure` of provideBookkeepingConfig:

```ts
// app.config.ts
import { provideAnnualStatementObligationActions } from '@service-soft/ngx-bookkeeping/api';
import { resolveHgbDisclosureObligationAction } from '@service-soft/ngx-bookkeeping/hgb-disclosure-action';

provideAnnualStatementObligationActions(resolveEBilanzObligationAction, resolveHgbDisclosureObligationAction)
```

It has "Disclose", and "Show disclosure" once it is done, which opens `HgbDisclosureDialogComponent` with these steps:
1. Download the balance sheet to deposit: only for a micro GmbH or UG, whose disclosure names the form `deposit` in its `documentForms`. `GET …/obligations/hgb-corporation/disclosure/document?form=deposit` of zibri 3.5 answers it as the XML of the company register, which the api records as downloaded, `documentIssuedAt`. A refusal, like before the adoption is recorded, goes to the `ErrorHandler` of the app.
2. Upload it to the [Publikations-Plattform](https://www.publikations-plattform.de), linked in a new tab: as a deposit, or for every other company, the annual accounts for disclosure.
3. Mark the disclosure as done, as an obligation recorded by hand is, which a deposit allows only once it was downloaded.

Downloading and marking need `fulfill` in the `grantedActions` of the obligation. The dialog loads with the app, as it is small. An obligation the api names `documentForms` of, while the app registers no action for it, shows that it can't be done here, as only an action downloads its document. `resolveObligationDocument` of BookkeepingService downloads one, and `document` of the paths names its path.

# The expenses
```html
<ngx-expenses [canManage]="mayManageExpenses" />
```

The expenses of the books in an `ngx-entity-table` of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity), the latest document first, 20 to a page. The filters of the supplier and document number columns find those whose name or number contains the text, both at once; the api filters and pages them, `GET /expenses?documentNumber&supplierName` of zibri 3.5. Each shows the day and number of its document, its supplier, its total with VAT, whether it is a draft, recorded, the correction of another or corrected, by which when that is on the page, which the api names by its `correctedByExpenseId`, and its due date. An expense opens in a dialog by its document date, or a click anywhere on its row, whose menu has its actions: one with a receipt downloads it, and with `canManage` a draft is recorded and a recorded one corrected, see below; a draft also has the icon that deletes it in its row.

With `canManage`, which `canManageExpenses` of the config sets for the whole app, like for `bookkeeping.expenses.manage`, "New expense" opens the form in a dialog, and a draft is edited there too; otherwise an expense opens to read it, as does a recorded one. A draft is recorded, which posts it on its document date, or deleted, each after a question of the config. The selected drafts are recorded or deleted at once from the menu "With selected" above the table, after one question, `recordSelectedTitle` and `deleteSelectedTitle` of the expense labels; recording takes only the drafts an open fiscal year holds the document date of. A draft needs no fiscal year, but recording it needs an open one that holds its document date: until then, its record button is disabled and its status says why, and while the books have no fiscal year at all, the expenses say that they are kept as drafts until one is added. A recorded expense isn't changed or deleted but corrected, once: the form starts with its values, and the api records the correction in its place and reverses its entry. The page then loads again. A refusal of the api, like for a day of a closed fiscal year, goes to the `ErrorHandler` of the app, like every error of ngx-entity, and the problems of values it refused show at their fields.

The form takes the supplier, with an optional address and VAT ID or as [one of your app](#the-suppliers-of-your-app), the number and day of the document, an optional due date, the open account the amounts before tax are posted on, its [currency](#an-expense-in-another-currency), and the [items](#the-items-of-an-expense) of the document. A receipt, a pdf, an image or the xml of an e-invoice, is uploaded once before the expense is saved, also when the api then refuses the expense, and archived unchanged. The form shows the receipt of an expense by the name and size of its file, `receiptFile` of the expense.

In books with a VAT method, the form asks for the day the document was received, `receivedOn`, when the expense has VAT and its document is of another month than today, as that day decides the month its VAT is deducted in. Otherwise it doesn't show.

An e-invoice the user chooses as the receipt, as its xml or a pdf that carries one, like a ZUGFeRD invoice, fills in the form, read by `POST /expense-receipts/proposal` of zibri 3.5, which the app turns on. It fills in the number and days of the document, its currency, the items, and the supplier while the form has none, chosen where it is one of [your app](#the-suppliers-of-your-app). The receipt then says what was read and what doesn't add up in it, or why it wasn't read, like for a credit note, as the api states it. While the supplier, like the one of `supplierId`, isn't the seller of the invoice, by VAT ID when both have one and by name otherwise, the form shows a checkbox that has to be checked to save it anyway, which isn't saved. An image isn't sent, and a file without an e-invoice and an api without the route change nothing.

The form is the one of `Expense`, an entity class of ngx-entity with `ExpenseSupplier` as its supplier, which `ExpenseService`, an `EntityService`, reads and writes through the `BookkeepingService`. So an app shows the expenses its own way with them, like `<ngx-entity-table [service]="expenseService" />`, or opens one with the `EntityDialogService`, with `ExpenseService` in the `providers` of its component, as it isn't provided in the root. `record` and `correct` of the service record a draft and correct a recorded expense.

With `canManageFixedAssets`, which `canManageFixedAssets` of the config sets for the whole app, like for `bookkeeping.fixed-assets.manage`, a recorded expense on an asset account, like a laptop, has "Record as fixed asset" in its menu. It opens the form of a [fixed asset](#the-fixed-assets) that starts with what the api proposes from the expense, `GET /fixed-assets/proposal?expenseId`: its name, account, day and what it posted on the account. The user adds the useful life, and the asset is recorded after a question.

## The items of an expense
The items are what the document bills, a row each: an optional description, the net, the VAT rate, and the gross. The user types the net or the gross, whichever the document states, and the form works out the other and the VAT, which can't be typed. Several items may have the same rate, and a discount is one below 0. Below them, the form adds them up like an invoice: the net, the VAT of each rate and the gross. Items typed by their gross add up to exactly the VAT a receipt states for the sum of them.

The items are on the account of the expense, unless the user checks "Post the items on different accounts", which gives each a field for its own. Where a supplier rounded differently, "The document states a different VAT" asks for the VAT of each rate, which may be off by 1 % of it, five cents at least and one euro at most, as the api takes it. An expense from before the items, or of an api that states none, shows one for each VAT rate.

## An expense in another currency
The amounts are in the currency the document states, the one of the books unless the user chooses another. The api converts them when the expense is recorded. Below the items, the form shows what it converts them at, like "1 EUR = 1.1698 USD on 04/01/2026", and about what the total is in the currency of the books. It is only about right, as the api may convert the VAT at the rate of its month. The rate is the one of the day of the document, or of the last day of what the expense is for where that is earlier.

For a currency no rate is published of, the form asks for the rate, how much of the currency one unit of the currency of the books is. It isn't saved without one. A recorded expense shows the rates it was posted at, and the table shows each total in the currency of its document.

The form asks `GET /exchange-rate` of zibri 3.5 for the rate, which the api turns on with `exchangeRateRoute` of its bookkeeping controller. An api without the route, or one that can't load the rate, shows no rate: the error goes to the `ErrorHandler` of the app, and the expense is saved without one.

## What an item is for the VAT
What an item without VAT means for the VAT isn't stated in its amounts, and neither is what the VAT is that a supplier from abroad states. So such an item asks for its VAT treatment, as zibri 3.5 asks it with `GET /vat-purchase-question`: a select of the answers the conformances of the api have for the country of the supplier and the VAT rate, each with what it means, like "A service, you owe 19%" of a supplier abroad, whose VAT the company owes itself. That VAT shows below the total, and so does an amount that is VAT the company deducts, like import VAT on the bill of a carrier. An expense isn't saved while an item lacks an answer.

- The country is the `countryId` of the supplier, which is filled in from its VAT ID. For a supplier that has neither, the form asks for the country below the items, and keeps it with the supplier of the expense.
- The answer starts with the one the last expense of the same supplier of your app has for the same VAT rate, which the form says, or with the one an e-invoice states.
- An item takes the answer the user chose for the item of the same VAT rate above it, or else for the first one with an answer, and follows it until the user chooses one for the item itself. So one answer is enough for a document of several items.
- For a period longer than the answer allows, like more than a year of a service from abroad, the form asks how it was supplied: all the time, like hosting, or finished at the end, like a project. The api then knows when its VAT is owed.

It asks nothing where the api requires no answer, which is up to its option `requireVatKinds` and to its VAT method, or doesn't turn on `vatRoutes`. An expense recorded without an answer that needs one is asked about in [the open questions](#the-open-questions).

## The expenses of a supplier
```html
<ngx-expenses [canManage]="mayManageExpenses" [supplierId]="supplierId" [supplier]="expenseSupplier" />
```

An app that keeps suppliers of its own, like a supplier table, shows the expenses of one of them, like on its page. `supplierId` is the id of that supplier, which the books keep with an expense without knowing what it names: only its expenses show, which the api filters by, `GET /expenses?supplierId`, also while filtering, and every new expense is saved with it. `supplier`, an `ExpenseSupplierModel` with its name, address and VAT ID, is that supplier: the form of a new expense names it instead of asking for it, and the expense keeps a copy. A checkbox lets the user change the copy where the document states another name, address or VAT ID, like the old address of an invoice from before a move, as an expense keeps the supplier as printed on its document. A draft changed and a correction don't send a `supplierId` unless the user chose another supplier: the api keeps the one of the draft, and gives the correction the one of the expense it corrects. Without both, the expenses are those of every supplier, and the supplier of a new one is chosen or typed in. Each expense still shows the name its document gives, which may differ from the one the app keeps now.

### The suppliers of your app
```ts
provideBookkeepingConfig({
    baseUrl: 'https://api.example.com/bookkeeping',
    resolveSuppliers: async () => await inject(SupplierService).resolveOptions(),
    addSupplier: async seller => await inject(SupplierService).add(seller)
})
```

With `resolveSuppliers` of the config, the form of an expense offers the suppliers of your app in a searchable select instead of fields to type in. It answers them as `BookkeepingSupplierOption`s: the `id` the books keep as `supplierId`, the `label` to choose by, and the `supplier`, whose name, address, VAT ID and `countryId`, the code of its country, the expense keeps a copy of. An e-invoice chooses the one with its seller's VAT ID, or its name when either has none, and the copy is then what the invoice states. For a seller that isn't among them, the form says so.

`addSupplier` makes "Add supplier" the last entry of the list of the select, also while the user searches and no supplier fits. It opens your own form, like a dialog, starts it with the seller of the e-invoice, if any, and answers the supplier it added, which the expense then has, or `undefined` when the user cancels. Both run in the injection context of the form.

`assignExpenseSupplier(id, supplierId)` of the `BookkeepingService` assigns an expense to a supplier of the app afterwards, or to none with `null`, also a recorded one, as the id is no part of what was posted, with `PUT /expenses/:id/supplier`. The api may not offer it: zibri, which needs 3.5 for all of this, offers it once the app turns on `expenseSupplierRoute` of its `BookkeepingController`.

# The fixed assets
```html
<ngx-fixed-assets [canManage]="mayManageFixedAssets" />
```

The fixed assets of the books (Anlagevermögen) in an `ngx-entity-table` of `@service-soft/ngx-bookkeeping/fixed-assets`, the latest acquired first, 20 to a page. Each shows its name, the day it was acquired, its cost, its useful life, what has been depreciated and what it is still worth, and whether it is in use, disposed of on a day, corrected or the correction of another. The api depreciates an asset in equal amounts each month from the month it was acquired, and posts the depreciation once a month has ended, so nothing here posts it. An asset opens to be read in a dialog, whose menu shows its depreciation schedule, each month with its depreciation, what has been depreciated and the book value after it, `GET /fixed-assets/:id/schedule`, and its write-downs and write-ups, `GET /fixed-assets/:id/value-changes`. A month with one says in a column of its own by how much it changed the value.

With `canManage`, which `canManageFixedAssets` of the config sets for the whole app, like for `bookkeeping.fixed-assets.manage`, "New fixed asset" records one in a dialog, with its name, its asset account, the day it was acquired, today or before, its cost and its useful life in months. A checkbox says that it doesn't wear out, like land, the work of a recognized artist or a domain: it has no useful life then, keeps its cost and shows no schedule. An asset is never changed or deleted. One in use is corrected, once, by the asset that replaces it, whose form starts with its values, and the api posts every month it changes anew; or it is disposed of, like when it was sold or scrapped, on the day the user gives, which depreciates it up to that month and posts what it is still worth onto the account the posting rules have for assets disposed of. A disposal that was a mistake is undone in the menu of the asset, after the question `undoFixedAssetDisposalConfirmDialogData` of the config. What it was sold for is an invoice or a payment of its own. A goodwill leaves only with its business, which its form asks to confirm.

An asset in use that is worth less for good, like a machine that broke or a goodwill that lost its value, is written down by an amount on a day, and one written down before is written up again once the reason is gone, which a goodwill never is. The api posts both, and spreads what is left over the rest of the useful life. A write-down that is in the books already, like an entry written by hand, is chosen from the entries on the account of the asset, whose amount and day it takes, so that it isn't posted twice. A mistake is undone in the list of the write-downs and write-ups, after the question `undoFixedAssetValueChangeConfirmDialogData` of the config.

A refusal of the api goes to the `ErrorHandler` of the app, and the problems of values it refused show at their fields.

`FixedAsset` is the entity class and `FixedAssetService` the `EntityService` that reads and writes them through the `BookkeepingService`, with `correct`, `changeValue`, `undoValueChange`, `dispose`, `undoDisposal`, `resolveSchedule`, `resolveValueChanges` and `resolveProposal` beside. The service isn't provided in the root: add it to the `providers` of your component. The routes need zibri 3.5, whose app mounts its `FixedAssetsController` at `fixed-assets` below the url of the books, `paths.fixedAssets` of the config.

# The E-Bilanz
```html
<ngx-e-bilanz [closedFiscalYearId]="fiscalYear.id" canPrepare canTransmit canManage />
```

The E-Bilanz of a closed fiscal year, which a German company keeping balance sheets files with the tax administration, § 5b EStG. [The annual statement](#the-annual-statement) opens it in a dialog from the obligation to file it, once the app provides its config, see [actions](#actions); `ngx-e-bilanz` of `@service-soft/ngx-bookkeeping/e-bilanz` is the same on its own, for the fiscal year of `closedFiscalYearId`, with its headings at `headingLevel`, the one of the books by default, and without its heading with `[showsHeading]="false"`, where one is above it already. `filed` emits once the E-Bilanz becomes filed while it shows, not for one filed already. It has a config of its own, `provideEBilanzConfig` of `@service-soft/ngx-bookkeeping/api`, with the url of its routes, beside the books of `provideBookkeepingConfig`, whose days, amounts and heading level it uses:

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

The heading shows the status of its E-Bilanz (not prepared, prepared, prepared before the books changed, filed, or filed and being corrected) and its deadline, then the steps of filing it, see [filing it step by step](#filing-it-step-by-step), and below them the records: each preparation, test, transmission and filing by hand, with when it was recorded, the ticket of a transmission and where it stands (started, accepted, refused, failed, result not known, or not received), what the tax administration answered or what failed, and its protocol to download from the `url` the api gives it. A transmission has two records: the one it started with, and the one of its result. A preparation that corrects a filed E-Bilanz names the record it corrects, by its `correctsFilingId`, and what it corrects.

`canPrepare`, `canTransmit` and `canManage` are what the user may do, like with `bookkeeping.e-bilanz.prepare`, `.transmit` and `.manage`; the view needs `bookkeeping.e-bilanz.read`. Without one, its buttons and the parts it needs don't show. Their defaults are `canPrepare`, `canTransmit` and `canManage` of `provideEBilanzConfig`, `false`.

## Filing it step by step
Filing it has three steps, `ui-stepper` of [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui). It opens at the step of how far the E-Bilanz is: its details while it isn't prepared, the review once the books changed since it was prepared, the last step once it is prepared, and every step done once it is filed, with how and when it was filed. The review opens once the details are complete, the last step once the review names nothing the E-Bilanz needs, and the user goes back to a done step by its name. Going to a step sends nothing.

1. **Details**: the balance sheet, the commercial one that is the tax balance sheet as well (Einheitsbilanz) or a tax balance sheet of its own, prefilled with the one the api proposes, `accountingStandardProposal` of its state (zibri 3.5): the one filed for the latest earlier fiscal year, else the Einheitsbilanz, as the books hold no tax adjustments. Books whose tax balance sheet states them otherwise, like pension provisions, get the commercial balance sheet with its reconciliation to the tax balance sheet (Überleitungsrechnung), the only one offered then, as the api refuses the others for them, and only for them. Its hint says where it comes from; an older api proposes none, and the select starts empty. Once it is prepared, the step shows the one it was prepared with. For each row of the statement of changes in fixed assets with accounts, the inputs of the figures the books don't state show, those of the latest preparation at first. The details stay editable after it is prepared. Below them, with `canManage`, the account mappings: the accounts mapped to a position of their own, and the accounts the findings of the review say need a position, with their balance in the fiscal year. They are an `ngx-entity-table` of `EBilanzAccountMapping`s, which the `EBilanzAccountMappingService` reads, provided by the view rather than in the root: the user maps an account, also one a finding names, and changes a mapping in a dialog, and deletes it after asking. Refusals of the api go to the `ErrorHandler` of the app. The review shows what the E-Bilanz states then.
2. **Review**: the preview of the details (`POST /fiscal-years/:id/preview`), loaded by itself whenever they or the books change, once they stopped changing for a moment, which keeps nothing. What it needs, as an error, each finding with the position, the field or the account it is about, linked to the figures, the row or the account that changes it, and the message of the api. A link opens the step of what it links to, and the positions above it, and moves the focus there. The finding of an empty balance sheet, `code` `balance-sheet-empty` (zibri 3.5), also links to `journalLink` of the config, where the books get their balances, once the app sets it; the E-Bilanz dialog closes then. While it needs something, going on moves the focus to the findings, at the top of the review. Then the content, with the version of its taxonomy, its balance sheet and the company with its tax number, in a tab each for the balance sheet, the income statement and the statement of changes in fixed assets. Each position is indented by its depth with its amount, a dash, read as NIL, for a position the tax administration asks for that the books don't state, which is correct, and the accounts it is made of below it, which a position shows and hides on its button, shown at first while it states an amount other than 0 or needs a change. A position a finding is about, and each it is summed into, needs a change: its row shows on the error tint, its label in red, and screen readers read so. Each row of the fixed assets is indented by the row it is summed into, and red as well where a finding is about it. For the commercial balance sheet, its tab says what the E-Bilanz states of them and switches between the values of the commercial balance sheet, the reconciliation values (`differences` of a row, zibri 3.5) and the tax balance sheet values they add up to, a dash where neither states one. A finding shows the commercial values again, whose rows it links to, or the tax balance sheet values for one with the `code` `fixed-asset-tax-value` (zibri 3.5). With `fixedAssetsLink` of the config, the tab says that an asset the books hold nothing of is stated only from the register of the fixed assets, and links to it. The company is the one of the settings of the books (`PATCH /settings` with `company`), not of the E-Bilanz.
3. **Send or file by hand**: sends it as a test and then for real, or downloads it and marks it as filed by hand. Sending it as a test, downloading it or marking it as filed by hand prepares it first (`POST /fiscal-years/:id/preparation`), where the latest preparation isn't what the details and the books state now; a user without `canPrepare` can't, and is told so. Below it, with `canManage`, the ELSTER certificate: whether one is uploaded and when, and uploading a new one with its PIN, which is sent once and never shown again. Its last button shows the records.

When the books changed since it was prepared, it opens at the review, and says why.

A fiscal year without records, like one filed with another program before the books were kept here, is marked as filed elsewhere from the details (`POST /fiscal-years/:id/filed-elsewhere` of the E-Bilanz, `recordFiledElsewhere` of the `EBilanzService`), after a question, with `apiRecordsFiledElsewhere: true` of `provideEBilanzConfig`, to a user who may send. A fiscal year no version of the taxonomy covers, `taxonomyVersion: null` of its state, can't be prepared at all: the E-Bilanz then only says so and offers marking it as filed elsewhere, without its steps, until it is filed.

### Correcting it once it is filed
A filed E-Bilanz is corrected (Berichtigung, § 153 AO) by preparing it again, like after [reopening its fiscal year](#the-annual-statement), correcting the books and closing it again, or once only what it states beside the books changed, like an account mapping or the company. Its status is then "Filed, being corrected", and it opens at the review with a note on how. Once the details or the books differ from what was filed, the details ask what the correction corrects, the `revisionStatus` of the `EBilanzPreparationInputModel`, which the api requires once it is filed and refuses before. There is no default, as only the user knows, and each choice says when it applies:

| Choice | `revisionStatus` | When |
|---|---|---|
| Errors corrected | `corrected` | The balance sheet or the income statement had an error, which is fixed now (berichtigt, § 4 (2) sentence 1 EStG) |
| A choice changed | `changed` | Nothing was wrong, but a choice the law allows is made differently now, like how an asset is valued (geändert, § 4 (2) sentence 2 EStG) |
| Both | `corrected-and-changed` | An error is fixed, and a choice is made differently as well |
| Only more detail | `more-detail` | The same figures as filed, only with more detail, like the accounts of each position |
| Another correction | `other-correction` | Only something outside the balance sheet and the income statement changed, like the details of the company (sonstige Korrektur) |

The preview and the preparation send it, so what is previewed is what is prepared. The correction is then tested and filed like the first E-Bilanz, and the filed one says how to correct it.

## Sending it
Nothing is ever sent by itself: every request that files the E-Bilanz is one the user pressed a button for. It is sent from the app, or filed by hand, which never needs a test. The buttons are in the last step, and each is disabled while the details are incomplete, the preview loads or names something the E-Bilanz needs, or, to a user without `canPrepare`, it isn't prepared as the details and the books state it; beside that:

| Button | Needs | Disabled while |
|---|---|---|
| Send as a test | `canTransmit` | the app can't send it, it is filed as prepared, a transmission runs, or a test has a result that is not known |
| Send to the tax administration | `canTransmit` | as above, with a transmission for real whose result is not known, and until a test of what the details and the books state now was accepted |
| Download, one per exporter of the api | `canPrepare` | the app has no exporter |
| Mark as filed by hand | `canTransmit` | it is filed as prepared, or a transmission runs |

Only sending it for real and marking it as filed by hand ask first.

Without a transmitter, `transmitterRegistered` of the api, the last step only offers filing by hand, beside a warning in place of sending: "Sending isn't set up in this app. Download the file, file it with another program and mark it as filed here. To send from here, ask your administrator to set up sending." With one, sending is a vertical `ui-stepper` without forms: the ELSTER certificate, sending it as a test, and sending it for real. The state moves it on, so only the step to do shows: the certificate until it is uploaded, the test until a test of the content the details hold was accepted, as a test only counts for the content it sent, then sending it for real. The user may go back to a done step by its name, like to replace the certificate. The test says "Needs a new test: the details or the books changed since the last one" or when it was refused. Any other disabled button says why and how to enable it, in words for its users. The view doesn't show the `transmitterUnavailableReason` of the api, which names what a developer sets up. Sending for real asks first, naming the company, its tax number, the fiscal year, when it was prepared, its taxonomy, its balance sheet and its accepted test, and that it is final; cancelling sends nothing. The api asks for a second factor of the user for it, which the `authInterceptor` of [@service-soft/ngx-auth](https://www.npmjs.com/package/@service-soft/ngx-auth) asks the user for with its `secondFactorPrompt`; without it, or when the user cancels, the view shows the refusal of the api. Marking it as filed by hand asks for the transmission protocol and the day it was filed, at most today, which are required, in a form of ngx-entity; a refusal of the api goes to the `ErrorHandler` of the app while the form stays open.

### Waiting for the result
The api sends in the background, as a transmission can take minutes: both routes answer `202` with the record the transmission started with, whose `status` is `transmitting`. Above the steps, the view then says "Sending to ELSTER… This can take several minutes. You can leave this page; the result is recorded.", and every button that sends waits. It loads the E-Bilanz again (`GET /fiscal-years/:id`) after 2 seconds, then each time half as long again as before, up to every 20 seconds, until the transmission in its `transmissions` has another `status`, also when it was opened while one ran. It stops once it has the result, or once the view is destroyed. Loading it again only reads: nothing is sent again, and nothing is retried. Then it says the result: accepted, refused with what the tax administration answered, or failed, with what failed, the `paragraphs` of its `error`, and that nothing was sent when the api says so (`mayHaveBeenSent` is false), after which it can be sent again.

A transmission whose result is not known, `unknown` or `failed` while it `mayHaveBeenSent`, may have reached the tax administration. The view warns "It may have been sent. Check in ELSTER whether it arrived before you do anything else.", with when it started and what failed, and no transmission of its kind, a test or one for real, is sent until it is settled. A user with `canTransmit` settles it once they checked ELSTER: it arrived, so they mark the E-Bilanz as filed by hand with the protocol of ELSTER, offered for a transmission for real, or it didn't, so they say "ELSTER did not receive it". A question says that it is only confirmed after checking ELSTER, and that sending it again files it twice if it did arrive; once confirmed, `POST /fiscal-years/:id/transmission-not-received` records each such transmission as `not-received`, with a second factor the `authInterceptor` asks for like for sending, and it can be sent again.

## Enabling sending and the download
Whether the E-Bilanz can be sent from the app is `transmitterConfigured` of the `EBilanzStateModel` the api answers, and what it can be downloaded as is its `exporters`. With the E-Bilanz plugin of zibri, see [filing the E-Bilanz](https://service-soft.github.io/zibri/plugins/e-bilanz/):

- **Sending** needs a transmitter, an `EBilanzTransmitterInterface` you provide with `E_BILANZ_TRANSMITTER_DI_VARIANT`, such as one sending through ERiC, and the ELSTER certificate of the company with its PIN, which a user with `canManage` uploads in a form in the first step of sending it, in the last step of filing it; its file field shows the uploaded one, `certificateFile` of the settings, and a PIN alone corrects the one of the uploaded certificate. The api refuses a PIN that doesn't open the certificate, which shows at its field. Other users read whether one is uploaded. Replacing one asks first, as the old one can't be restored. None is registered for you, so an app starts with filing by hand.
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
`provideEBilanzConfig` sets the `baseUrl` of the E-Bilanz and the defaults of its view, for the whole app, or for a part of it when you add it to the providers of a component or route. It provides the `EBilanzService` there as well, which reads it, so the E-Bilanz of that part loads from its `baseUrl`. Values you leave out keep the ones of the parent, single paths and labels included:

| Option | Default |
|---|---|
| `baseUrl` | required — the url of the E-Bilanz routes of your api |
| `paths` | the paths of [the routes of the E-Bilanz](#the-routes-of-the-e-bilanz), like `{ preview: 'preview', certificate: 'settings/certificate' }` |
| `canPrepare`, `canTransmit`, `canManage` | `false` — the defaults of `canPrepare`, `canTransmit` and `canManage` of the view |
| `journalLink` | `undefined` — the `routerLink` of [the journal](#the-journal) in your app, like `['/bookkeeping', 'journal']`, which the finding of an empty balance sheet links to |
| `fixedAssetsLink` | `undefined` — the `routerLink` of the register of the fixed assets in your app, like `['/bookkeeping', 'fixed-assets']`. The statement of changes in fixed assets then says that an asset the books hold nothing of in the year, such as one depreciated in full before it and still held, is stated only once it is in the register, and links to it. Leave it out for an api without the register (zibri 3.5) |
| `labels` | the English texts of the view, by part: `common`, `preparation`, `review`, `filing`, `records`, `accountMappings` and `certificate` |

Its days, amounts and heading level are those of `provideBookkeepingConfig`, its texts are [translated](#translating) like the others, with ids like `@@ngx-bookkeeping.api.eBilanz.filing.testTransmission`, and the stepper's own buttons, like "Next", are those of `provideStepperConfig` of `@service-soft/ui/stepper`.

# Downloads
Every report downloads as a pdf, the one your api renders, with the same fiscal year, form, account and period the view shows, and the annual statement downloads the export of its fiscal year. The file is saved under the name the api gives it in its `Content-Disposition`, which an api of another origin exposes with `Access-Control-Expose-Headers`, or under the name of the report. The download is a request of `HttpClient`, so it carries what your interceptors add, like the tenant and the token of `@service-soft/ngx-auth`, and the file is held in memory until it is saved, which for the export with all documents of a year can be large. A download that fails says so.

# The routes of the api
The `BookkeepingService` sends these requests below the `baseUrl`, as the `BookkeepingController` of the bookkeeping plugin of zibri answers them. The dates of the models arrive as the strings of json, and the service answers them as `Date`, as the models declare them.

| Request | Answers | Used by | Permission in zibri |
|---|---|---|---|
| `GET /settings` | the `BookkeepingSettingsModel`, whose `currency` the amounts are in | every view | `bookkeeping.read` |
| `GET /accounts` | every `BookkeepingAccountModel`, by number | the journal, the entry form, the ledger, the annual statement | `bookkeeping.read` |
| `GET /fiscal-years` | every `FiscalYearModel`, the earliest first | every view but the entry form | `bookkeeping.read` |
| `GET /fiscal-years/proposal` | the `BookkeepingFiscalYearProposalModel`: the fiscal year to add next, prefilled, with what it needs and what to know | the fiscal years | `bookkeeping.read` |
| `POST /fiscal-years` with a `NewFiscalYearModel` | the `FiscalYearModel` added | the fiscal years | `bookkeeping.manage` |
| `PATCH /fiscal-years/:id` with a `FiscalYearChangeModel` | the `FiscalYearModel` changed | the fiscal years | `bookkeeping.manage` |
| `GET /fiscal-years/:id/statement-forms` | the `BookkeepingStatementFormChoicesModel`: the forms of both statements, and the one that applies to each | the statements | `bookkeeping.read` |
| `GET /fiscal-years/:id/closing-proposals` | every `BookkeepingClosingProposalModel` | the annual statement | `bookkeeping.close-fiscal-year` |
| `POST /fiscal-years/:id/closing` with a `FiscalYearClosingModel` | the `FiscalYearClosingResultModel` | the annual statement | `bookkeeping.close-fiscal-year` |
| `POST /fiscal-years/:id/annual-statement` | the `FiscalYearModel` with `annualStatementStartedAt`, with `annualStatementStartRoute` | the annual statements | `bookkeeping.close-fiscal-year` |
| `POST /fiscal-years/:id/reopening` with a `FiscalYearReopeningModel` | the `FiscalYearReopeningResultModel`, with a second factor | the annual statement | `bookkeeping.reopen-fiscal-year` |
| `GET /fiscal-years/:id/export?documents` | the zip archive, `BookkeepingExportOptionsModel` as its query | the annual statement | `bookkeeping.export` |
| `GET /fiscal-years/:id/obligations` | every `BookkeepingObligationModel` the conformances ask of the closed fiscal year | the annual statements, the annual statement | `bookkeeping.read` |
| `GET /posting-rule-sets?fiscalYearId` | every `PostingRuleSetModel` of the fiscal year, or of all without one, by the day it is valid from | the fiscal years, the annual statement, the entry form of books with a VAT method | `bookkeeping.read` |
| `POST /posting-rule-sets` with a `NewPostingRuleSetModel` | the `PostingRuleSetModel` added | the fiscal years | `bookkeeping.manage` |
| `PUT /posting-rule-sets/:id` with a `PostingRulesModel` | the `PostingRuleSetModel` with its rules replaced | the fiscal years | `bookkeeping.manage` |
| `PUT /fiscal-years/:id/obligations/:conformance/:name/fulfillment` with a `BookkeepingObligationFulfillmentDataModel` | the `BookkeepingObligationModel` done | the annual statement | `bookkeeping.fulfill-obligations` |
| `DELETE /fiscal-years/:id/obligations/:conformance/:name/fulfillment` | the `BookkeepingObligationModel` open again | the annual statement | `bookkeeping.fulfill-obligations` |
| `GET /fiscal-years/:id/obligations/:conformance/:name/document?form=` | the document, like the XML of a deposit | the dialog of the disclosure | `bookkeeping.fulfill-obligations` |
| `GET /fiscal-years/:id/obligations/:conformance/:name/fill-in` | the `BookkeepingObligationFillInModel`, how to fill in its forms by hand | the annual statement | `bookkeeping.fulfill-obligations` |
| `GET /fiscal-years/:id/obligations/:conformance/:name/export?exporter=` | its file in one of its `exporters` | the annual statement, what is due during the year | `bookkeeping.fulfill-obligations` |
| `GET /warnings` | every `BookkeepingWarningModel` the conformances of the fiscal year the current day falls in warn of | the warnings | `bookkeeping.read` |
| `PATCH /settings` with a `vatMethod` | the `BookkeepingSettingsModel` with the method in `vatMethods` | the VAT method | `bookkeeping.manage` |
| `POST /settings/vat-method-preview` with a `BookkeepingVatMethodModel` | the `VatMethodPreviewModel`, storing nothing | the VAT method | `bookkeeping.manage` |
| `GET /settings/vat-method-offers` | every `VatMethodOfferModel`: the changes of the method the company needs to make or may make, none for books that have nothing to do with VAT; `404` for an api without them | the VAT method | `bookkeeping.manage` |
| `GET /vat-questions` | every open `VatQuestionModel` | the open questions about the VAT | `bookkeeping.read` |
| `POST /entries/:id/vat-records` with a `VatAnswerModel` | the `JournalEntryDetailsModel` with its VAT records | the open questions about the VAT | `bookkeeping.post` |
| `GET /vat-purchase-question?day&countryId&rate` | the `VatPurchaseQuestionModel` for an amount of the VAT rate, without one for an amount without VAT | the expenses and the open questions about the VAT | `bookkeeping.read` |
| `GET /vat-purchase-accounts` | every `VatPurchaseAccountDetailsModel`, an account of VAT the company owes itself, of its input tax or of import VAT, with the kinds of purchases it is for; `404` for an api without them | the entry form of books with a VAT method and the open questions about the VAT | `bookkeeping.read` |
| `GET /vat-payment-accounts` | the `VatPaymentAccountsModel`: the accounts of something bought or sold with what to ask about its VAT, those it is paid from or owed on, and by what opening balances are known; `404` for an api without them | the entry form of books with a VAT method and the open questions about the VAT | `bookkeeping.read` |
| `GET /exchange-rate?currency&day` | the `ExchangeRateModel`, with a `rate` of null for a currency none is published of, with `exchangeRateRoute` | the expenses in another currency | `bookkeeping.read` |
| `PUT /expenses/:id/vat-answer` with an `ExpenseVatAnswerModel` | the `ExpenseModel` with the days, or what its amounts are | the open questions about the VAT | `bookkeeping.expenses.manage` |
| `PUT /invoices/:id/vat-replacement` with a `VatReplacementAnswerModel` | the `VatReplacementModel` | the open questions about the VAT | `bookkeeping.post` |
| `GET /invoices/:id/vat-sale-question` | the `VatInvoiceSaleQuestionModel`: the items of an invoice that charge no VAT and don't say what was sold, with what to ask about each | the open questions about the VAT | `bookkeeping.post` |
| `PUT /invoices/:id/vat-sale-answer` with a `VatSaleAnswerModel` | the `VatInvoiceKindsModel` | the open questions about the VAT | `bookkeeping.post` |
| `PUT /vat-number-checks/:id/explanation` with a `VatNumberExplanationModel` | the `VatNumberCheckDetailsModel` | the open questions about the VAT | `bookkeeping.post` |
| `PUT /invoices/:id/vat-number`, `PUT /entries/:id/vat-number` with a `VatSaleNumberAnswerModel` | the `VatSaleNumberModel` | the open questions about the VAT | `bookkeeping.post` |
| `GET /vat-stated-kinds` | every `VatStatedKindModel`, something sold with VAT or exempt from it that a return states apart; `404` for an api that doesn't tell it apart | the entry form of books with a VAT method, the open questions about the VAT | `bookkeeping.read` |
| `GET /vat-uncharged-kinds` | every `VatUnchargedKindModel`, something sold without VAT that isn't exempt, with the VAT categories of it; `404` for an api that doesn't tell it apart | the posting rules, the entry form of books with a VAT method | `bookkeeping.read` |
| `POST /invoices/:id/vat-correction-preview` with a `VatInvoiceCorrectionPreviewInputModel` | the `VatInvoiceCorrectionPreviewModel`: the items, the VAT to choose from and the totals of the invoice issued in place of it, storing nothing | the open questions about the VAT | `bookkeeping.post` |
| `POST /invoices/:id/vat-correction` with a `VatInvoiceCorrectionInputModel` | the `InvoiceModel` issued in place of it | the open questions about the VAT | `bookkeeping.post` |
| `GET /input-tax-objects` | every `InputTaxObjectDetailsModel` with its corrections; `404` for an api without them | the input tax to correct | `bookkeeping.read` |
| `GET /input-tax-objects/proposal?fixedAssetId&expenseId` | the `InputTaxObjectProposalModel` of a fixed asset or an expense | the open questions about the VAT | `bookkeeping.post` |
| `POST /input-tax-objects`, `PUT /input-tax-objects/:id` with an `InputTaxObjectInputModel` | the `InputTaxObjectModel` | the input tax to correct, the open questions about the VAT | `bookkeeping.post` |
| `DELETE /input-tax-objects/:id` | nothing, taking back what was corrected | the input tax to correct | `bookkeeping.post` |
| `GET /reports/monthly-results?fiscalYearId` | the `BookkeepingMonthlyResultsModel`: the revenue, the expenses and the result of each month of the fiscal year and of the whole year | the overview | `bookkeeping.read` |
| `GET /entries?page&limit&from&until&accountId` | the `JournalEntryPageModel`: a page of `JournalEntryDetailsModel`s, by posting day and number, each with its `reversedByEntryId`, and the `debit` and `credit` of all entries that match, `JournalEntryQueryModel` as its query | the journal | `bookkeeping.read` |
| `POST /entries` with a `NewJournalEntryModel` | the `JournalEntryDetailsModel` posted | the entry form, the annual statement | `bookkeeping.post` |
| `POST /entries/:id/reversal` with a `JournalEntryReversalModel` | the `JournalEntryDetailsModel` of the reversal | the journal | `bookkeeping.post` |
| `POST /entries/:id/receipts` with the `file`, and `isDeliveryProof` for a proof of a delivery, as `multipart/form-data` | the `JournalEntryDetailsModel` with its receipts, since zibri 3.5 | the journal | `bookkeeping.post` |
| `PUT /entries/:id/receipts/:receiptId` with a `JournalEntryReceiptLinkInputModel`, `DELETE /entries/:id/receipts/:receiptId` | the `JournalEntryDetailsModel` with its receipts, since zibri 3.5 | the journal | `bookkeeping.post` |
| `GET /receipts/:id/file` | the file of the receipt, since zibri 3.5 | the journal | `bookkeeping.read` |
| `GET /reports/journal.pdf?from&until` | the journal of the period as a pdf | the journal | `bookkeeping.read` |
| `GET /reports/ledger?accountId&from&until` | the `BookkeepingLedgerReportModel` | the ledger | `bookkeeping.read` |
| `GET /reports/trial-balance?fiscalYearId&until` | the `BookkeepingTrialBalanceModel` | the trial balance | `bookkeeping.read` |
| `GET /reports/balance-sheet?fiscalYearId&form` | the `BookkeepingStatementModel` | the balance sheet | `bookkeeping.read` |
| `GET /reports/income-statement?fiscalYearId&form` | the `BookkeepingStatementModel` | the income statement | `bookkeeping.read` |
| `GET /reports/<report>.pdf` | each report above as a pdf, with the same query | the view of the report | `bookkeeping.read` |
| `GET /expenses?page&limit&documentNumber&supplierName&supplierId` | a `PaginationResult` of `ExpenseModel`s, the latest document first, `ExpenseQueryModel` as its query | the expenses | `bookkeeping.read` |
| `POST /expenses` with an `ExpenseDataModel` | the `ExpenseModel` of the draft | the expenses | `bookkeeping.expenses.manage` |
| `PUT /expenses/:id` with an `ExpenseDataModel` | the `ExpenseModel` of the draft changed | the expenses | `bookkeeping.expenses.manage` |
| `DELETE /expenses/:id` | nothing | the expenses | `bookkeeping.expenses.manage` |
| `POST /expenses/:id/recording` | the `ExpenseModel` recorded and posted | the expenses | `bookkeeping.expenses.manage` |
| `POST /expenses/:id/correction` with an `ExpenseDataModel` | the `ExpenseModel` of the correction | the expenses | `bookkeeping.expenses.manage` |
| `PUT /expenses/:id/supplier` with an `ExpenseSupplierAssignmentModel` | the `ExpenseModel` assigned, since zibri 3.5 and only where the app turns it on | `assignExpenseSupplier` of the service | `bookkeeping.expenses.manage` |
| `POST /expense-receipts` with the `file` as `multipart/form-data` | the `ExpenseReceiptModel` archived | the expenses | `bookkeeping.expenses.manage` |
| `GET /expense-receipts/:id/file` | the file of the receipt, since zibri 3.4 | the expenses | `bookkeeping.read` |
| `POST /expense-receipts/proposal` with the `file` as `multipart/form-data` | the `ExpenseReceiptProposalModel` of an e-invoice, since zibri 3.5 | the expenses | `bookkeeping.expenses.manage` |
| `GET /fixed-assets?page&limit` | a `PaginationResult` of `FixedAssetDetailsModel`s, since zibri 3.5 | the fixed assets | `bookkeeping.read` |
| `GET /fixed-assets/:id` | the `FixedAssetDetailsModel` | the fixed assets | `bookkeeping.read` |
| `GET /fixed-assets/:id/schedule` | every `FixedAssetDepreciationMonthModel`, the first month first | the fixed assets | `bookkeeping.read` |
| `GET /fixed-assets/proposal?expenseId` | the `FixedAssetProposalModel` of a recorded expense on an asset account | the expenses | `bookkeeping.fixed-assets.manage` |
| `POST /fixed-assets` with a `FixedAssetInputModel` | the `FixedAssetDetailsModel` recorded | the fixed assets, the expenses | `bookkeeping.fixed-assets.manage` |
| `POST /fixed-assets/:id/correction` with a `FixedAssetInputModel` | the `FixedAssetDetailsModel` of the correction | the fixed assets | `bookkeeping.fixed-assets.manage` |
| `POST /fixed-assets/:id/disposal` with a `FixedAssetDisposalModel` | the `FixedAssetDetailsModel` disposed of | the fixed assets | `bookkeeping.fixed-assets.manage` |
| `POST /fixed-assets/:id/disposal/cancellation` | the `FixedAssetDetailsModel` in use again | the fixed assets | `bookkeeping.fixed-assets.manage` |
| `GET /fixed-assets/:id/value-changes` | every `FixedAssetValueChangeModel`, the undone ones included | the fixed assets | `bookkeeping.read` |
| `POST /fixed-assets/:id/value-changes` with a `FixedAssetValueChangeInputModel` | the `FixedAssetDetailsModel` written down or up | the fixed assets | `bookkeeping.fixed-assets.manage` |
| `POST /fixed-assets/:id/value-changes/:changeId/cancellation` | the `FixedAssetDetailsModel` without it | the fixed assets | `bookkeeping.fixed-assets.manage` |

Days in a query are written as `2026-03-31`, and in a body as their midnight UTC. A page of `GET /entries` holds at most 100 entries, so keep `pageSize` at 100 or below. Change the paths with `paths` of the config. Every route answers the books of the active tenant, which the `authInterceptor` of ngx-auth sends. `lastPosting` of the service changes with every entry the app posts, reverses, closes or reopens a fiscal year with, with every expense it records or corrects, and with every fixed asset it records, corrects or disposes of, which post as well; the journal and the closing load again after each. It is a `BookkeepingPosting`: the `JournalEntryDetailsModel` posted, the `ExpenseModel` whose entry is its `postedEntryId`, or the `FixedAssetDetailsModel` whose months or book value left were posted. The months the api posts on its own once they ended don't change it.

# Configuration
`provideBookkeepingConfig` sets the `baseUrl` and the defaults of the views, for the whole app, or for a part of it when you add it to the providers of a component or route. It provides the `BookkeepingService` and the `BookkeepingSourceDocumentService` there as well, which read it, so the views and dialogs of that part load from its `baseUrl`; an app that extends one provides its own after the config, in the same providers, with `useClass`. Values you leave out keep the ones of the parent, single paths, labels and dialog texts included:

| Option | Default |
|---|---|
| `baseUrl` | required — the url of the bookkeeping routes of your api |
| `paths` | the paths of the table above, like `{ entries: 'entries', statementForms: 'statement-forms', journal: 'reports/journal' }` |
| `pageSize` | `20` — how many entries a page of the journal and expenses a page of the expenses have, at most 100 |
| `dateFormat` | `{ year: 'numeric', month: '2-digit', day: '2-digit' }` — the days of the books, as the options of `Intl.DateTimeFormat` in the `LOCALE_ID`; replaced as a whole |
| `headingLevel` | `2` — the level of the headings inside the views; their sections are headed one level below |
| `conformances` | `{}` — what the conformances of your api are called, by name, like `{ 'ug-legal-reserve': 'Legal reserve of a UG' }` |
| `canReopen` | `false` — the default of `canReopen` of the annual statement |
| `canManageExpenses` | `false` — the default of `canManage` of the expenses and of `canManageExpenses` of the open questions about the VAT |
| `canManageFixedAssets` | `false` — the default of `canManage` of the fixed assets and of `canManageFixedAssets` of the expenses |
| `canManageFiscalYears` | `false` — the default of `canManage` of the annual statements, of the annual statement and of the VAT method |
| `canPostEntries` | `false` — the default of `canPost` of the journal, of `canAnswer` of the open questions about the VAT and of `canManage` of the input tax to correct |
| `resolveBankAccounts` | `undefined` — loads the bank accounts of your app as `{ id, label }` for the [posting rules](#the-posting-rules), in the injection context of the view; without it, they show none |
| `resolveSuppliers`, `addSupplier` | `undefined` — load the [suppliers of your app](#the-suppliers-of-your-app) for the form of an expense, and add one from it; without them, the user types the supplier in |
| `labels` | the English texts of the views, by view: `common`, `journal`, `entryForm`, `ledger`, `trialBalance`, `statements`, `fiscalYears`, `annualStatement`, `obligations`, `expenses`, `fixedAssets`, `vat`, `vatInvoiceCorrection` and `inputTaxObjects` |
| `postProposalConfirmDialogData`, `closeConfirmDialogData`, `recordExpenseConfirmDialogData`, `deleteExpenseConfirmDialogData`, `deleteFiscalYearConfirmDialogData`, `undoFixedAssetDisposalConfirmDialogData`, `undoFixedAssetValueChangeConfirmDialogData` | the title, text and buttons of the questions before posting a proposed entry, closing a fiscal year, recording an expense, deleting a draft, deleting a fiscal year, undoing the disposal of a fixed asset and undoing a write-down or a write-up of one |

## Translating
The default texts are `$localize` with an id of their own, like `@@ngx-bookkeeping.api.journal.reverse`, so `ng extract-i18n` puts them into the messages of your app, and you translate them like its own texts. The library needs `@angular/localize` for that, `ng add @angular/localize`, also in an app of one language. A build with `localize` fills the texts in, so no part of `@angular/localize` reaches the browser. The defaults are made once the config is injected, so translations an app loads at runtime with `loadTranslations` apply as well. A text of `provideBookkeepingConfig` replaces the default in every language. So translate a default in your messages, and change it in the config only to say something else.

German ships with the library: `locale/messages.de.xlf` of the package is an XLIFF 1.2 file with a German target for each of its texts, and its `package.json` names it in `"translations": { "de": "./locale/messages.de.xlf" }`. A merge of the translations of an app's dependencies reads that field and fills these targets into the German messages of the app, so German needs no translation of your own. The labels of the positions of a statement, the names of its forms, and the names of the accounts are data of your api, in the language it answers in.

# License
MIT.
