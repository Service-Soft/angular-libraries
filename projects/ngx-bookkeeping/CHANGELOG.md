# Changelog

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
