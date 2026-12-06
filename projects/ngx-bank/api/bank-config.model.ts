import { ConfirmDialogData } from '@service-soft/ui/dialog';
import { HeadingLevel } from '@service-soft/ui/heading';

import { BankLabels } from './bank-labels.model';
import { BankPaths } from './bank-paths.model';
import { TransactionApprovalFilter } from './transaction-approval-filter.type';
import { TransactionStatusFilter } from './transaction-status-filter.type';

/**
 * Where the bank accounts are, and the values their views use.
 */
export type BankConfig = {
    /**
     * The url of the bank routes of your api, like 'https://api.example.com/bank'. Undefined until provideBankConfig
     * sets it, which every request needs.
     */
    baseUrl: string | undefined,
    /**
     * The url of the invoicing routes of your api, like 'https://api.example.com/invoicing', where the invoices a
     * transaction is matched with by hand are found and named. Undefined until provideBankConfig sets it, which
     * matching with an invoice needs.
     */
    invoicingUrl: string | undefined,
    /**
     * The url of the bookkeeping routes of your api, like 'https://api.example.com/bookkeeping', where the expenses and
     * the accounts of the books a transaction is matched with by hand are found and named. Undefined until
     * provideBankConfig sets it, which matching with an expense or an account needs.
     */
    bookkeepingUrl: string | undefined,
    /**
     * The paths of the routes below their urls.
     */
    paths: BankPaths,
    /**
     * How many statements or transactions a page of a table has.
     */
    pageSize: number,
    /**
     * How the days of the bank are shown, as the options of Intl.DateTimeFormat in the LOCALE_ID of the app. By default
     * like the date inputs of ui write them: '12/31/2026' in 'en-US' or '31.12.2026' in 'de'.
     */
    dateFormat: Intl.DateTimeFormatOptions,
    /**
     * The level of the headings inside the views, like the one of a transaction opened from the table. Their sections
     * are headed one level below.
     */
    headingLevel: HeadingLevel,
    /**
     * Which transactions show by their status by default: every one, or those of a status. The `status` of
     * `ngx-bank-transactions` changes it for one view.
     */
    transactionStatusFilter: TransactionStatusFilter,
    /**
     * Which transactions show by whether a match of them awaits an approval by default: every one, those whose match
     * awaits one, or those without. The `approval` of `ngx-bank-transactions` changes it for one view.
     */
    transactionApprovalFilter: TransactionApprovalFilter,
    /**
     * Whether the transactions show only the first page by default, without the filters to choose, the pages and
     * opening a transaction. The `compact` of `ngx-bank-transactions` changes it for one view.
     */
    compactTransactions: boolean,
    /**
     * The currency a new account starts with, as an ISO 4217 code like 'EUR'.
     */
    defaultCurrency: string,
    /**
     * The name of the approval action whose requests match a transaction, as your api registers it. The suggestions of
     * a transaction are the pending requests of it, and a match of the user is proposed as one.
     */
    matchAction: string,
    /**
     * What the reasons of a suggestion are called, by the name the api gives them, like
     * `{ INVOICE_NUMBER: 'The payer names the invoice number' }`. A reason without one shows its name. Replaced as a
     * whole by provideBankConfig.
     */
    matchReasons: Record<string, string>,
    /**
     * The texts of the views.
     */
    labels: BankLabels,
    /**
     * The question before reversing a match.
     */
    reverseMatchConfirmDialogData: ConfirmDialogData
};