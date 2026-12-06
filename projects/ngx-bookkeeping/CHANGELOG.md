# Changelog

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.
- `lastPosting` of `BookkeepingService` is a `BookkeepingPosting`, the `JournalEntryDetailsModel` posted or the
  `ExpenseModel` whose recording or correction posted its entry, as it changes with those as well: an app that reads
  the entry of it checks that it is one, like with `'lines' in posting`.

### Features
- `@service-soft/ngx-bookkeeping/expenses`: the expenses, searched by document number or supplier, a page at a time,
  each with its receipt to download. With `canManage`, a new expense is entered as a draft in a dialog, with its
  supplier, its amounts per VAT rate, whose VAT the form suggests, and its receipt; a draft is changed, recorded or
  deleted, and a recorded expense corrected once. `ngx-expense-form` is the form on its own. Needs the bookkeeping plugin of
  zibri 3.4, which serves the file of a receipt and names the correction of an expense.
- `BookkeepingService` sends the requests of the expenses and their receipts, and the config has `canManageExpenses`,
  the texts of `labels.expenses`, and the questions before recording an expense and deleting a draft. Recording and
  correcting an expense change `lastPosting`, so the journal and the closing load again.
- The E-Bilanz view counts a fiscal year whose E-Bilanz was filed elsewhere, a record of the kind `filed-elsewhere` of
  zibri 3.4, as filed, and names it "Filed elsewhere" among the records (`labels.eBilanz.records.kinds`).

## 22.4.0

First release.

### Features
- `@service-soft/ngx-bookkeeping/api`: `BookkeepingService`, `EBilanzService`, their configs and the utilities for
  amounts, days and fiscal years.
- `@service-soft/ngx-bookkeeping/journal` and `/journal-entry-form`: the journal, reversing an entry, and posting a
  balanced one.
- `@service-soft/ngx-bookkeeping/ledger`, `/trial-balance`, `/statement`, `/balance-sheet` and `/income-statement`: the
  reports, the statements with the year before and as a pdf.
- `@service-soft/ngx-bookkeeping/fiscal-years`: the fiscal years, their closing with proposals, the export for a tax
  audit, and reopening a closed year with `canReopen` of the config. A year whose E-Bilanz was filed asks for a
  confirmation, once `provideFiscalYearFilingResolver(EBilanzService)` tells it which ones are.
- `@service-soft/ngx-bookkeeping/e-bilanz`: preparing, reviewing, testing and filing the E-Bilanz of a fiscal year in
  steps, with its records, account mappings and certificate in tabs. The transmission runs in the background and the
  view follows it. A transmission that may have been sent stays open until its result is known or it is confirmed as
  not received, and a filing after the first one is a correction, with its `revisionStatus`.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
