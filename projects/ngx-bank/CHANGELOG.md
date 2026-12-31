# Changelog

## 22.5.1

### Breaking changes
- `provideBankConfig` provides the `BankService` as well, so the views and their dialogs use the config of the injector
  it is in, like a route, where they used the one of the application before. Its matches go to the
  `ApprovalRequestService` of the same injector, so `provideApprovalRequestsConfig` goes beside it. An app that extends
  the service provides its own after the config, in the same providers, with `useClass`.
- `BankAccountService`, `BankStatementService` and `BankStatementTransactionService` aren't provided in the root
  anymore: the views provide their own, and a component that injects one adds it to its `providers`.
- The matching proposes a match by hand in a dialog of `@service-soft/ngx-entity` 22.5.1, opened by the button
  "Match by hand" next to the suggestions, instead of a form below them. It searches the targets with `searchOptions`,
  and what the api refuses goes to the `ErrorHandler` instead of a message in the form. `manual` of the labels of the
  matching is the button and the heading of the dialog. New label `target`, the input of the target, which was named
  by its type.
- The button that closes the dialog of a transaction is an icon, named like before.
- `@fortawesome/free-solid-svg-icons` is a peer dependency, for the icons of buttons, which `@service-soft/ui` has as
  well.
- Requires `@service-soft/ngx-entity` 22.5.1, which `ngx-bank-accounts` is built on: install it, and add
  `@import "@service-soft/ngx-entity";` to the global stylesheet.
- `added` of the labels of the accounts is removed, as the dialog that adds an account closes once it is added.
- `ngx-bank-statements` is an `ngx-entity-table` of the statements of every account, instead of a select of the
  account above a table of its statements:
  - A column says which account each statement is of, and its filter shows the statements of one, while more than one
    account is in use; with one, it is left out.
  - A statement opens in a dialog, with its account and the transactions first imported with it, instead of below the
    table.
  - A failure to load them goes to the `ErrorHandler` of the app, and the table says they couldn't be loaded, instead
    of the alert of the view.
- `BankAccountModel` of zibri-contract has `closedAt`, which needs `zibri` and `zibri-contract` 3.5.0. The accounts
  labels have the new keys `edit`, `status`, `closed`, `closedAt` and `closedAtHint`, and the statements labels
  `close`: labels built in full by hand add them.
- `ngx-bank-transactions` has its filters in the headers of the columns of its table, instead of above it:
  - The booking date filters by the period; removing it shows every day.
  - The status filters by any of the match statuses of `BankTransactionMatchStatus` of zibri-contract, `OPEN`,
    `AWAITING_APPROVAL` and `MATCHED`, through `matchStatus` of `GET /transactions`, which needs `zibri` 3.5.0.
    `status` takes one or several of them, like `?status=OPEN&status=AWAITING_APPROVAL`, instead of `'all'`, `OPEN` or
    `MATCHED`; `OPEN` alone are now those no suggested match awaits an approval of, which `?status=OPEN&approval=none`
    showed. `transactionStatusFilter` of the config is a list of them, every one for none.
  - `approval`, `transactionApprovalFilter` of the config, and the types `TransactionStatusFilter` and
    `TransactionApprovalFilter` are removed: the status has `AWAITING_APPROVAL`.
  - A column says which account each transaction is of, and filters by it, while more than one account is in use; with
    one, it is left out, and the transactions of every account show.
  - The column of what is open is removed: an opened transaction shows it. A transaction a suggested match of which
    awaits an approval says so in its status, `awaitingApproval` of the labels.
  - `periodHint`, `allStatuses`, `approval`, `allApprovals` and `notAwaitingApproval` of the transactions labels are
    removed.
- A refused import of a statement, reversal of a match, download of the document of a match and suggestion of matches
  go to the `ErrorHandler` of the app, like the dialog of `@service-soft/ngx-error-handling`, instead of a message in
  the view. A match is reversed from the question that confirms it, which stays open while the api refuses.
- The suggestions of the matching are a `ui-list` of `@service-soft/ui` 22.5.1.

### Features
- Money paid back to a customer is matched by hand with the credit note, which needs `zibri` 3.5.0: the search of the
  invoices finds the credit notes with something left to pay back too, and only what is paid in the direction of the
  transaction. `findTargets` of the `BankService` takes `received` for it. A credit note is named as one, by the new
  key `creditNote` of the common labels, which labels built in full by hand add.
- A payment is matched by hand with an expense in another currency, which needs `zibri` 3.5.0: the form asks what it pays
  of the expense, and fills it in where the bank says it or the payment is about the whole expense. An opened transaction
  shows what was paid in another currency, and what its matches pay of such an expense. `matchReasons` has the text of
  `CONVERTED_AMOUNT`. Labels built in full by hand add `targetAmount` and `targetAmountHint` of the matching, and `targetAmount` and `instructedAmount` of the transactions.
- A payment matched by hand with an account of the books asks what its VAT is, where the api needs it. It starts with
  the answer given last for the same recipient and account, and one whose payment needs an expense says what to do
  instead. It needs `zibri` 3.5.0 with `vatRoutes` of the `BookkeepingController`; without them, nothing is asked.
  `findVatPaymentQuestion` of the `BankService` loads the question, and `vatPaymentQuestion` of the paths says where.
  It asks the same of money received for something sold, whose VAT needs an invoice. Labels of the matching built in full by
  hand add `vatKind`, `vatProposed`, `vatNeedsExpense`, `vatNeedsInvoice` and `vatOfSale`.
- `ngx-bank-balances` of the new entry `@service-soft/ngx-bank/bank-balances`, for a dashboard: the balance the latest
  statement of each account in use closes with, and the day of it, as a `ui-metric`. `balances` of the labels has its
  texts.
- `resolveMatchesById` of the `BankService` loads matches by their ids in one request, with `ids` of `GET /matches`,
  which needs `zibri` 3.5.0. With `resolveTargets` it finds the documents of the entries a journal shows that matches
  posted.
- A match that was reversed shows folded together with its reversal under one line, like "Reversed: Invoice 2026-0005
  Sample Corp, €500.00" (`reversedMatch` of the transactions labels), as they cancel each other out; it opens to show
  both. The books keep both, as a posted entry is never deleted.
- A match of a transaction opened from the table downloads the document of its target: the pdf of an invoice, or the
  receipt of an expense that has one (`document` and `documentOf` of the transactions labels). `resolveTargets` and
  `resolveTargetFile` of BankService resolve the targets with the urls of their documents, and download one;
  `invoicePdf`, `expenseReceipts` and `receiptFile` of the paths say where. `resolveTargetNames` answers as before.
- An opened statement links the file it was imported from, which downloads it, `GET /statements/:id/file`, which
  needs `zibri` 3.5.0 with `statementFileRoute` of the `BankController`. `resolveStatementFile` of the `BankService`
  loads it, and `statementFile` of the paths says where.
- The dialog of an account shows its IBAN grouped in fours, as people read it: `resolvePage` of the
  `BankAccountService` answers the accounts with it.
- `ngx-bank-accounts` is an `ngx-entity-table`, whose button adds an account in a dialog, instead of a form below the
  table. `BankAccount` and `BankAccountService` of `@service-soft/ngx-bank/bank-accounts` are its entity and service.
- The currency of a new account in `ngx-bank-accounts` is chosen from the currencies of ISO 4217, found by their code
  or their name in the language of the app, instead of typed as a code.
- `resolveAccountsUrl` of `BankService`.
- A row of `ngx-bank-accounts` opens its account in a dialog, which renames it, and closes it on a day once it isn't
  used anymore or opens it again, with `updateAccount` of `BankService` (`PATCH /accounts/:id`, with
  `accountChangeRoute` of the `BankController` of zibri 3.5.0), which `update` of `BankAccountService` sends. Its IBAN
  and currency can't be changed. A closed account shows a badge.
- `BankStatement`, `BankStatementService`, `BankStatementTransaction` and `BankStatementTransactionService` of
  `@service-soft/ngx-bank/bank-statements`, and `resolveStatementsUrl` and `resolveTransactionsUrl` of `BankService`.
- `canImport` of `ngx-bank-transactions` shows a button that imports a statement in a dialog,
  `StatementUploadDialogComponent` of `@service-soft/ngx-bank/statement-upload`, into the account shown first.
- `ngx-bank-statement-upload` has the account to import into, `[(accountId)]`, the first one by default. A CAMT.053
  file fills in the account it is of and keeps it from being chosen until another file is, and a file of an IBAN
  without an account is refused before it is sent. `headingLevel` sets the level of the heading of what was imported.
- `findInCamt` of `BankIbanUtilities` finds the IBANs of the accounts of a CAMT.053 file.
- The labels of the upload `open`, `close`, `accountFromFile`, `severalAccounts` and `noAccountOfIban`.

### Fixes
- The buttons of a match stay together at the end of its row, and wrap below it as one.
- A transaction opened from the table of `ngx-bank-transactions` opens in a dialog (`lg`), with a close button
  (`close` of the transactions labels), rather than below the table, where it was easy to miss.
- The matching of a transaction opened from the table no longer shows once its matches leave nothing of it open, and
  shows again once a match is reversed.
- `ngx-bank-transactions`, `ngx-bank-statements` and `ngx-bank-statement-upload` show only that there is no bank
  account yet while the tenant has none, without their filters or the upload. Their filters and the upload show once
  the accounts loaded, so they don't show and hide again while they load.
- The period filter of `ngx-bank-transactions` keeps its start and end in one row.
- The selects of the filters keep their width when an option is chosen, instead of growing with its label.

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.
- `period` of `ngx-bank-transactions` also takes `'all'` for every day: an app that binds `[(period)]` to a signal of
  `InputDateRange | undefined` widens it to `InputDateRange | 'all' | undefined`.

### Features
- `resolveTransactions` of `BankService` sends `awaitingApproval`, so `status: OPEN` with `awaitingApproval: false`
  loads the transactions a person still has to match (zibri 3.4).
- `@service-soft/ngx-bank/bank-transactions`: a filter of whether a match of a transaction awaits an approval, and the
  inputs `status` and `approval`, so a link sets the filters, like `?status=OPEN&approval=none&period=all` with
  `withComponentInputBinding()`. The types `TransactionStatusFilter` and `TransactionApprovalFilter`
  are exported by `@service-soft/ngx-bank/api`. `compact` shows the first page alone, by the filters of the inputs,
  without the filters to choose, the pages and opening a transaction, like on a dashboard; `pageSize` overrides the one
  of the config. The defaults of `status`, `approval` and `compact` are `transactionStatusFilter`,
  `transactionApprovalFilter` and `compactTransactions` of the config, which also apply to a filter a router sets to
  undefined.

### Fixes
- `@service-soft/ngx-bank/bank-transactions`: routed with `withComponentInputBinding()`, as the README shows it, the
  view failed to load, as the router sets `period`, which its route has no value of, to undefined. An undefined `period`
  now shows the current month.
- The README says an api may let the proposer of a match approve it, as `proposerMayApprove` of the bank plugin of zibri
  3.4 does for a company of one person.

## 22.4.0

First release.

### Features
- `@service-soft/ngx-bank/api`: `BankService`, its config and the utilities for amounts, IBANs, days and matches.
- `@service-soft/ngx-bank/bank-accounts`: the bank accounts, adding one with its IBAN checked.
- `@service-soft/ngx-bank/statement-upload`: uploading a CAMT.053 statement.
- `@service-soft/ngx-bank/bank-statements`: the statements with their balances.
- `@service-soft/ngx-bank/bank-transactions`: the transactions, the details of one, and reversing its match.
- `@service-soft/ngx-bank/bank-matching`: reviewing the suggested matches as approval requests, and matching by hand.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
