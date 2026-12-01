# Changelog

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
