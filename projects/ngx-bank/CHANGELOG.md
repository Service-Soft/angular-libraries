# Changelog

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
