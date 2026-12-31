# ngx-bank
The views of the bank accounts your api keeps: adding an account, uploading a CAMT.053 statement, the statements with their balances, the transactions with what of each is open, and matching a transaction with what it pays. A suggested match is an approval request, which a person reviews and approves with [@service-soft/ngx-approval-requests](https://www.npmjs.com/package/@service-soft/ngx-approval-requests) before it is recorded, and a match of the user is proposed the same way. Every amount is written in the language of your app with the currency of its account.

It reads and sends the bank data through the models of [zibri-contract](https://www.npmjs.com/package/zibri-contract), like `BankTransactionModel` and `BankMatchModel`, which any api can answer; the bank plugin of [zibri](https://www.npmjs.com/package/zibri) is one that does. It is built on [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui), shows the messages of the api with [@service-soft/ngx-error-handling](https://www.npmjs.com/package/@service-soft/ngx-error-handling), and is styled with Tailwind CSS.

# Table of Contents
- [ngx-bank](#ngx-bank)
- [Table of Contents](#table-of-contents)
- [Requirements](#requirements)
- [Setup](#setup)
- [Days and amounts](#days-and-amounts)
- [The bank accounts](#the-bank-accounts)
- [The statement upload](#the-statement-upload)
- [The statements](#the-statements)
- [The balances](#the-balances)
- [The transactions](#the-transactions)
- [The matching](#the-matching)
  - [Matching by hand](#matching-by-hand)
- [The routes of the api](#the-routes-of-the-api)
- [Configuration](#configuration)
  - [Translating](#translating)
- [License](#license)

# Requirements
Angular 22 with `@angular/localize`, which [translates the texts](#translating), and `@angular/aria`, which the selects are built on, and Tailwind CSS 4. The models come from [zibri-contract](https://www.npmjs.com/package/zibri-contract) 3.5 or later. The matching shows the review of a suggestion with `@service-soft/ngx-approval-requests/approval-request`, which shows its changes with [@service-soft/ngx-change-sets](https://www.npmjs.com/package/@service-soft/ngx-change-sets). The bank accounts are a table and a dialog of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity), whose decorators need `"experimentalDecorators": true` in your `tsconfig.json`.

```sh
npm install @service-soft/ngx-bank @service-soft/ngx-approval-requests @service-soft/ngx-change-sets @service-soft/ngx-entity @service-soft/ngx-error-handling @service-soft/ui @angular/aria zibri-contract
ng add @angular/localize
```

# Setup
Your Tailwind generates the css. Add the packages to your global stylesheet:

```css
@import "tailwindcss";
@import "@service-soft/ui";
@import "@service-soft/ngx-error-handling";
@import "@service-soft/ngx-change-sets";
@import "@service-soft/ngx-entity";
@import "@service-soft/ngx-approval-requests";
@import "@service-soft/ngx-bank";
```

Give it the url of the bank routes of your api, the urls of its invoicing and bookkeeping routes, where the invoices, expenses and accounts of the books a user matches a transaction with are found, and the url of its approval request routes, where the suggestions are decided and the matches of the user are proposed, and `HttpClient`, which it sends the requests with:

```ts
// app.config.ts
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { provideBankConfig } from '@service-soft/ngx-bank/api';

export const appConfig: ApplicationConfig = {
    providers: [
        provideHttpClient(),
        provideRouter(routes, withComponentInputBinding()),
        provideBankConfig({
            baseUrl: 'https://api.example.com/bank',
            invoicingUrl: 'https://api.example.com/invoicing',
            bookkeepingUrl: 'https://api.example.com/bookkeeping'
        }),
        provideApprovalRequestsConfig({
            baseUrl: 'https://api.example.com/approval-requests',
            actions: { 'bank.match': 'Match a bank transaction' }
        })
    ]
};
```

```ts
// app.routes.ts
export const routes: Routes = [
    {
        path: 'bank/accounts',
        title: 'Bank accounts',
        loadComponent: async () => (await import('@service-soft/ngx-bank/bank-accounts')).BankAccountsComponent
    },
    {
        path: 'bank/upload',
        title: 'Import a statement',
        loadComponent: async () => (await import('@service-soft/ngx-bank/statement-upload')).StatementUploadComponent
    },
    {
        path: 'bank/statements',
        title: 'Statements',
        loadComponent: async () => (await import('@service-soft/ngx-bank/bank-statements')).BankStatementsComponent
    },
    {
        path: 'bank/transactions',
        title: 'Transactions',
        loadComponent: async () => (await import('@service-soft/ngx-bank/bank-transactions')).BankTransactionsComponent
    }
];
```

Every view is an entry point of its own, so each page loads only its own code. They read the `BankService` and the config of `@service-soft/ngx-bank/api`. The headline of each page is yours, like the `title` of its route; the headings inside the views start at the `headingLevel` of the config, `2` by default. The views load again after every change the app makes through the `BankService`, like an added account or an imported statement, and after every decision of the `ApprovalRequestService`.

# Days and amounts
The day a transaction was booked on is held by the api as its midnight UTC, and the views show it as it is, written with `Intl` in the `LOCALE_ID` of your app like the date inputs write it, `11/30/2026` in `en-US` or `30.11.2026` in `de` (`dateFormat` of the config changes the options); the date inputs of ui hold the midnight of a day in the time zone of the browser, so a period sends the days the user chose wherever the browser is. The period of a statement and the moment it was imported are shown in the time zone of the browser. `BankDayUtilities` of the api entry point converts both ways for code of your own.

Amounts are the decimal strings of the api, like `'1190'` or `'-9.9'`, negative for money paid. The views write them with `Intl` in the `LOCALE_ID` of your app, in the currency of the account they are of, with its minor units, like `€1,190.00` in `en-US` or `1.190,00 €` in `de`. What of a transaction is open is its amount without the sign, less what its matches match, a reversal matching a negative amount; the views show it with the sign of the transaction, like its amount, so money paid is open as `-€850.00`. The list of the transactions shows what the api answers for each; a transaction opened, and the matching, which load the matches of their one transaction anyway, add it up from those in minor units. `BankAmountUtilities` and `BankMatchUtilities` have the same for your own code.

# The bank accounts
```html
<ngx-bank-accounts />
```

The accounts by name, with their IBAN in groups of four and a badge of a closed one, in an `ngx-entity-table`, whose button adds one in a dialog: its IBAN, its name and its currency, the `defaultCurrency` of the config at first. The currency is one of ISO 4217, which the user finds by its code or its name in the `LOCALE_ID` of your app. The browser checks the IBAN before it is sent, its form and its check digits (ISO 13616), and shows the error at the input like any other, so an IBAN with a typing error never reaches the api. `BankIbanUtilities` checks and writes IBANs for your own code. The api stores the IBAN in capitals and without spaces, and refuses one the tenant has an account of already, which goes to the `ErrorHandler` of your app, like the dialog of `@service-soft/ngx-error-handling`, while the dialog stays open.

A row opens its account in a dialog, `edit` of the labels of the accounts, which renames it and closes it on the day `closedAt` names once it isn't used anymore; emptying the day opens it again. Its IBAN and currency only show there, as its statements are of them. It sends what changed with `PATCH /accounts/:id`. A closed account keeps its statements and transactions, and a statement of it is still imported, like an old one filed late. While only one account is in use, the statements and the transactions leave out which account each is of and the choice of the account, as a closed one tells nothing apart.

The api answers every account at once, so the table pages and orders them in the browser. `BankAccount` and `BankAccountService` of `@service-soft/ngx-bank/bank-accounts` are the entity and the `EntityService` of the table, for a dialog or table of your own: add the service to the `providers` of your component, as it isn't provided in the root. The texts of the entity are the ones of the config.

A statement is imported into the account of its IBAN, so add an account before its first statement. While there is none, the transactions, the statements and the upload say so, without their filters or the upload.

# The statement upload
```html
<ngx-bank-statement-upload />
```

Takes a CAMT.053 file, the statement export every SEPA bank offers, and imports every statement of it. It then shows what was stored: the statements with their account, period and opening and closing balance, how many statements and transactions were new, and how many were imported before and skipped, so the same file twice, or files whose periods overlap, store each transaction once. A file the api refuses imports nothing, and its message goes to the `ErrorHandler` of your app, like the dialog of `@service-soft/ngx-error-handling`, like for a statement of an IBAN the tenant has no account of, or one that doesn't continue the statement imported before it, which names the statement to import first.

Above the file is the account to import into, the one of `[(accountId)]` or the first one. A CAMT.053 file names the accounts it has statements of, and the api imports each statement into the account of its IBAN, so once a file is chosen the account shows the one of the file, or that it has several, and can't be chosen until another file is. A file of an IBAN the tenant has no account of is refused before it is sent, saying which IBAN to add an account of first.

To import from another view, open `StatementUploadDialogComponent` with the `DialogService` of `@service-soft/ui/dialog`, with the id of the account to import into first: `dialogService.open(StatementUploadDialogComponent, accountId, { size: 'lg' })`. The transactions do so with `canImport`.

# The statements
```html
<ngx-bank-statements />
```

The statements of every account, the latest period first, a page at a time, with their opening and closing balances, in an `ngx-entity-table`. While more than one account is in use, a column says which account each statement is of, and its filter shows the statements of one account; with one account in use it tells nothing apart, so it is left out, and the statements of a closed account come after, as they are older. A statement opened from the table shows in a dialog, with its account, period, balances and format, the file it was imported from as a link that downloads it, `GET /statements/:id/file`, and the transactions first imported with it, a page at a time. A failure to load them goes to the `ErrorHandler` of your app, and the table says they couldn't be loaded. `BankStatement`, `BankStatementService`, `BankStatementTransaction` and `BankStatementTransactionService` of `@service-soft/ngx-bank/bank-statements` are the entities and services of the tables; the transactions are read below their statement, the `scope` of the service. The services aren't provided in the root: a component of yours that uses one adds it to its `providers`.

# The balances
```html
<ngx-bank-balances />
```

The balance of each account in use, the one its latest statement closes with, as a `ui-metric` with the day of it below, like on a dashboard: a statement is imported by hand, so the balance is as old as it. An account without a statement says so, and a closed account doesn't show. It asks `GET /accounts`, and `GET /statements?accountId&limit=1` for each account. Its texts are `balances` of provideBankConfig.

# The transactions
```html
<ngx-bank-transactions [(period)]="period" />
```

The transactions booked in a period, the latest first, a page at a time, each with its amount and how far its matching is: open, partly matched, awaiting the approval of a suggested match, or matched; what of it is open shows once it is opened. The filters are in the headers of the columns. The booking date filters by the period, the current month at first, or the one you bind with `[(period)]`; removing it shows every transaction. The status filters by any of the match statuses of `BankTransactionMatchStatus` of zibri-contract: `OPEN`, those a person still has to match, `AWAITING_APPROVAL`, those with something open a suggested match of which awaits an approval, and `MATCHED`. While more than one account is in use, a column says which account each transaction is of, and filters by it; with one account in use it tells nothing apart, so it is left out. `status` and `period` are inputs too, so a link sets them, routed with `withComponentInputBinding()`: `?status=OPEN&period=all` shows every transaction a person still has to match, of every day, and `?status=OPEN&status=AWAITING_APPROVAL` every one with something open; a value that is no match status filters nothing. `compact` shows the first page alone, by these inputs, without the filters, the pages and opening a transaction, like on a dashboard that links to the whole list: `<ngx-bank-transactions compact [pageSize]="5" [status]="BankTransactionMatchStatus.OPEN" period="all" />`. The api filters and pages them, `GET /transactions` with the account, the days, `matchStatus` and the page, so the view loads one page whatever the period; a filter starts over on the first page. The api reads the matches of every transaction of the other filters for a status, so a long history is best narrowed by the period.

`canImport` shows a button above the table that imports a statement in a dialog, into the account the filter of its column shows, or the first one: bind it to whether the user may import, like `ZibriBankPermissions.BANK_STATEMENTS_IMPORT` of zibri, which the api checks again. Without it, the view only reads.

A transaction opened from the table loads its matches, `GET /matches?transactionId`, and shows what the bank says of it, like its counterparty, IBAN, payment reference and references, and its matches, each with its target, amount, the payment difference it accepts as paid of an invoice, and who confirmed it when. A match is reversed from the question that confirms it, which stays open with its message in the `ErrorHandler` of your app when the api refuses: the api records a match of the negative amount, and what it matched is open again on both sides. Neither a reversal nor a match reversed already can be reversed. A failed download of the document of a match goes to the `ErrorHandler` as well. Below is the [matching](#the-matching) of the transaction. It stays open while the table shows another page or loads again, like after a decision.

# The matching
```html
<ngx-bank-matching [transaction]="transaction" />
```

`BankMatchingComponent` of `@service-soft/ngx-bank/bank-matching` is the matching of a transaction, as the transactions show it below an opened one, or anywhere you have a `BankTransactionModel`: what of it is open, from its matches, and the matches the api suggests for it that wait for a decision, `GET /transactions/:id/suggestions`, the most confident first. Each shows what its target is, the summary of the api, the amount, its score and the reasons for it, and the payment difference approving it accepts as paid of its invoice, like a cent a customer paid short. A match with an account of the books, like a deposit of share capital, is marked as one a person confirms, as the api never approves one on its own, whatever its score.

Review opens the review of the approval request of the suggestion in [@service-soft/ngx-approval-requests](https://www.npmjs.com/package/@service-soft/ngx-approval-requests) below the suggestions, by its `requestId`, headed one level below them, where a person approves or rejects it with a note after confirming. Once decided, the matching loads again, and the review stays with its outcome. Suggest matches again has the api suggest matches for every transaction not matched in full, like once the invoice of a payment was created after its statement was imported; a refusal goes to the `ErrorHandler` of your app.

## Matching by hand
The button "Match by hand" next to the suggestions opens a dialog of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) that proposes a match of the user: the type of the target, an invoice, an expense or an account of the books, the target, the amount, what of the transaction is open at first, and why. The amount is at most what is open, and the button is off once nothing is. What the api refuses goes to the `ErrorHandler` of the app. The match is proposed as an approval request of the `matchAction` of the config, `'bank.match'`, with a `BankMatchInputModel` as its input, which another person who confirms matches approves; the api refuses the proposer approving their own, unless it lets them, as `proposerMayApprove` of the bank plugin of zibri does for a company of one person.

The targets are searched by what the user typed, a moment after they stopped, with `searchOptions` of ngx-entity, its number or the name of whom it is of, and each shows its number and that name:

- **Invoices**: the issued invoices with something open, `GET /invoices?search&issued=true&open=true&type=INVOICE` of the invoicing routes, at the `invoicingUrl`, and the credit notes with something left to pay back, with `type=CREDIT_NOTE`. Money received only offers what is paid that way: the invoices you issued, and the credit notes of self-billed ones. Money paid offers the others.
- **Expenses**: `GET /expenses?search` of the bookkeeping routes, at the `bookkeepingUrl`.
- **Accounts of the books**: the open accounts, `GET /accounts?search&open=true` of the bookkeeping routes, whose number starts with the search or whose name contains it.

An expense in another currency than the transaction asks what the payment pays of it, in the currency of the expense, once it is chosen. It is filled in with what the bank says was paid, `instructedAmount` of the `BankTransactionModel`, while nothing of the transaction is matched and that is no more than the expense, or with the whole expense where the payment is within 5 % of it at the rate it was recorded at. Its label names the currency, and the text below it what the amount of the match is at that rate. An opened transaction shows what the bank says was paid, and what each match pays of such an expense. `findConversion` of the `BankService` and `resolveConversion` of `BankMatchUtilities` do the same for your own code. It needs `zibri` 3.5.0, as an api before it has no expenses in other currencies.

A payment matched with an account of the books asks what its VAT is, where the api needs it, `GET /vat-payment-question` of the bookkeeping routes, once the account is chosen. The question and its answers are those of the api, each with what it means. The answer starts with the one given last for the same recipient and account, and says so. An answer whose payment needs an expense, or the invoice of something sold, says what to do instead, and keeps the form from being sent. Money received is asked about as well where the api needs it, like what a machine was sold for. Nothing is asked about an account that needs no answer, or where the api has no such route. `findVatPaymentQuestion` of the `BankService` loads the question for your own code.

The matches of a transaction name their target the same way, each target once, by `GET /invoices/:id`, `GET /expenses/:id` and `GET /accounts/:id`, a closed account as well. A target whose request fails, like one the api has no more, shows its id, and the others their names. `findTargets` and `resolveTargetNames` of the `BankService` do the same for your own code. Who confirmed a match is named by `resolveActorName` of the `ApprovalRequestService`, see [the names of users](https://www.npmjs.com/package/@service-soft/ngx-approval-requests#the-names-of-users).

# The routes of the api
The `BankService` sends these requests, those of the bank below the `baseUrl`, as the `BankController` of the bank plugin of zibri answers them, those of the invoices below the `invoicingUrl`, as its `InvoicingController` answers them, and those of the expenses and the accounts of the books below the `bookkeepingUrl`, as its `BookkeepingController` answers them. Those of the approval requests go through the `ApprovalRequestService` of ngx-approval-requests. The dates of the models arrive as the strings of json, and the services answer them as `Date`, as the models declare them.

| Request | Answers | Used by | Permission in zibri |
|---|---|---|---|
| `GET /accounts` | every `BankAccountModel`, by name | the accounts, the upload, the statements, the transactions, the balances | `bank.transactions.read` |
| `POST /accounts` with a `NewBankAccountModel` | the `BankAccountModel` added | the accounts | `bank.accounts.manage` |
| `PATCH /accounts/:id` with a `BankAccountChangeModel` | the `BankAccountModel` changed | the accounts, renaming, closing and reopening one | `bank.accounts.manage` |
| `POST /statements` with the file as the part `file` of a multipart body | the `BankStatementImportModel` | the upload | `bank.statements.import` |
| `GET /statements?page&limit&accountId` | a `PaginationResult<BankStatementModel>`, the latest period first | the statements, the balances | `bank.transactions.read` |
| `GET /statements/:id/file` | the file a statement was imported from, named by `content-disposition` | an opened statement | `bank.transactions.read` |
| `GET /transactions?page&limit&accountId&statementId&from&until&matchStatus` | a `PaginationResult<BankTransactionDetailsModel>`, each transaction with its `openAmount` and `awaitingApproval`, the latest booking first, `BankTransactionQueryModel` as its query | the transactions, the statements | `bank.transactions.read` |
| `GET /transactions/:id/suggestions` | every `BankTransactionSuggestionModel` waiting for a decision, the most confident first | the matching | `bank.transactions.read` |
| `GET /matches?page&limit&transactionId` | a `PaginationResult<BankMatchModel>`, the latest confirmed first | an opened transaction, the matching | `bank.matches.read` |
| `POST /matches/:id/reversal` | the `BankMatchModel` reversing it | an opened transaction | `bank.matches.confirm` |
| `POST /matches/suggestions` | the `ApprovalRequestDetailsModel`s proposed | the matching | `bank.matches.suggest` |
| invoicing: `GET /invoices?page&limit&search&issued=true&open=true&type` | a `PaginationResult<InvoiceModel>`, `InvoiceQueryModel` as its query | the matching by hand | `invoicing.invoices.read` |
| invoicing: `GET /invoices/:id` | the `InvoiceModel` | the matches of an opened transaction | `invoicing.invoices.read` |
| bookkeeping: `GET /expenses?page&limit&search` | a `PaginationResult<ExpenseModel>`, `ExpenseQueryModel` as its query | the matching by hand | `bookkeeping.read` |
| bookkeeping: `GET /expenses/:id` | the `ExpenseModel` | the matches of an opened transaction, the matching by hand with an expense | `bookkeeping.read` |
| bookkeeping: `GET /accounts?search&open=true` | the open `BookkeepingAccountModel`s of the search, by number, `BookkeepingAccountQueryModel` as its query | the matching by hand | `bookkeeping.read` |
| bookkeeping: `GET /vat-payment-question?accountId&transactionId` | the `VatPaymentQuestionModel` | the matching by hand of a payment with an account | `bookkeeping.read` |
| bookkeeping: `GET /accounts/:id` | the `BookkeepingAccountModel`, closed or not | the matches of an opened transaction | `bookkeeping.read` |
| approval requests: `GET /:id` | the `ApprovalRequestDetailsModel` of a suggestion | the review in the matching | `approval-requests.read` |
| approval requests: `POST /` with the action, a `BankMatchInputModel` as the input, and the reason | the `ApprovalRequestDetailsModel` proposed | the matching by hand | `bank.matches.suggest` |

zibri answers `PATCH /accounts/:id` and `GET /statements/:id/file` once your `BankController` turns them on with `accountChangeRoute` and `statementFileRoute`, and `404` until then. It answers `GET /vat-payment-question` once your `BookkeepingController` turns its VAT routes on with `vatRoutes`; without it, the form doesn't ask. Deciding a suggestion in the review takes `approval-requests.decide` and `bank.matches.confirm`. A page of the bank, invoicing and bookkeeping routes holds at most 100 rows, so keep `pageSize` at 100 or below. Days in a query are written as `2026-11-30`. Change the paths with `paths` of the config. Every route answers the bank data of the active tenant, which the `authInterceptor` of ngx-auth sends. `revision` of the `BankService` changes with every change the app makes through it; read it in the params of a resource of your own to load it again after each.

# Configuration
`provideBankConfig` sets the `baseUrl` and the defaults of the views, for the whole app, or for a part of it when you add it to the providers of a component or route. It provides the `BankService` there as well, which reads it, so the views and dialogs of that part load from its `baseUrl`; the `BankService` sends matches to approve with the `ApprovalRequestService` of where it is, so `provideApprovalRequestsConfig` goes beside it. Values you leave out keep the ones of the parent, single paths, labels and dialog texts included:

| Option | Default |
|---|---|
| `baseUrl` | required — the url of the bank routes of your api |
| `invoicingUrl` | required to match with invoices — the url of the invoicing routes of your api |
| `bookkeepingUrl` | required to match with expenses and accounts of the books — the url of the bookkeeping routes of your api |
| `paths` | the paths of the table above, like `{ transactions: 'transactions', transactionSuggestions: 'suggestions', invoices: 'invoices', expenses: 'expenses', bookkeepingAccounts: 'accounts', vatPaymentQuestion: 'vat-payment-question' }` |
| `pageSize` | `20` — how many statements or transactions a page of a table has, at most 100 |
| `dateFormat` | `{ year: 'numeric', month: '2-digit', day: '2-digit' }` — the days, as the options of `Intl.DateTimeFormat` in the `LOCALE_ID`; replaced as a whole |
| `headingLevel` | `2` — the level of the headings inside the views; their sections are headed one level below |
| `transactionStatusFilter` | `[]` — the match statuses whose transactions show, every one for none, the default of `status` of the transactions |
| `compactTransactions` | `false` — whether the transactions show the first page alone, the default of `compact` |
| `defaultCurrency` | `'EUR'` — the currency a new account starts with |
| `matchAction` | `'bank.match'` — the name of the approval action whose requests match a transaction |
| `matchReasons` | what the reasons of zibri's suggestions are called, like `{ INVOICE_NUMBER: 'The payer names the invoice number' }`; a reason without one shows its name; replaced as a whole |
| `labels` | the English texts of the views, by view: `common`, `accounts`, `upload`, `statements`, `transactions` and `matching` |
| `reverseMatchConfirmDialogData` | the title, text and buttons of the question before reversing a match |

## Translating
The default texts are `$localize` with an id of their own, like `@@ngx-bank.api.transactions.reverse`, so `ng extract-i18n` puts them into the messages of your app, and you translate them like its own texts. The library needs `@angular/localize` for that, `ng add @angular/localize`, also in an app of one language. A build with `localize` fills the texts in, so no part of `@angular/localize` reaches the browser. The defaults are made once the config is injected, so translations an app loads at runtime with `loadTranslations` apply as well. A text of `provideBankConfig` replaces the default in every language. So translate a default in your messages, and change it in the config only to say something else.

German ships with the library: `locale/messages.de.xlf` of the package is an XLIFF 1.2 file with a German target for each of its texts, and its `package.json` names it in `"translations": { "de": "./locale/messages.de.xlf" }`. A merge of the translations of an app's dependencies reads that field and fills these targets into the German messages of the app, so German needs no translation of your own. The summaries of the suggestions, the names of the accounts and the payment references are data of your api, in the language it answers in.

# License
MIT.