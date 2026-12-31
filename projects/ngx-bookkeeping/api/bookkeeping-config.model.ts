import { ConfirmDialogData } from '@service-soft/ui/dialog';
import { HeadingLevel } from '@service-soft/ui/heading';
import { ExpenseSupplierModel } from 'zibri-contract';

import { BookkeepingBankAccountOption } from './bookkeeping-bank-account-option.model';
import { BookkeepingLabels } from './bookkeeping-labels.model';
import { BookkeepingPaths } from './bookkeeping-paths.model';
import { BookkeepingSupplierOption } from './bookkeeping-supplier-option.model';

/**
 * Where the books are, and the values their views use.
 */
export type BookkeepingConfig = {
    /**
     * The url of the bookkeeping routes of your api, like 'https://api.example.com/bookkeeping'. Undefined until
     * provideBookkeepingConfig sets it, which every request needs.
     */
    baseUrl: string | undefined,
    /**
     * The paths of the routes below the baseUrl.
     */
    paths: BookkeepingPaths,
    /**
     * How many entries a page of the journal has.
     */
    pageSize: number,
    /**
     * How the days of the books are shown, as the options of Intl.DateTimeFormat in the LOCALE_ID of the app. By
     * default like the date inputs of ui write them: '12/31/2026' in 'en-US' or '31.12.2026' in 'de'.
     */
    dateFormat: Intl.DateTimeFormatOptions,
    /**
     * The level of the headings inside the views, like the sections of a fiscal year. Their sections are headed one
     * level below.
     */
    headingLevel: HeadingLevel,
    /**
     * The conformances of the api, the rules of a law the books are held to, by their name, with what they are called,
     * like `{ 'ug-legal-reserve': 'Legal reserve of a UG' }`. The closing shows who proposes an entry by it, or by
     * the name the config doesn't call anything.
     */
    conformances: Record<string, string>,
    /**
     * Whether the user may reopen a closed fiscal year, like with `bookkeeping.reopen-fiscal-year`, which the fiscal
     * years show the button by while their `canReopen` isn't set. False by default.
     */
    canReopen: boolean,
    /**
     * Whether the user may enter, change, delete, record and correct expenses, like with
     * `bookkeeping.expenses.manage`, which the expenses show their buttons by while their `canManage` isn't set, and
     * the open questions about the VAT the answers about expenses by while their `canManageExpenses` isn't. False by
     * default.
     */
    canManageExpenses: boolean,
    /**
     * Whether the user may record, correct and dispose of fixed assets, also from a recorded expense, like with
     * `bookkeeping.fixed-assets.manage`, which the fixed assets and the expenses show their buttons by while their
     * `canManage` and `canManageFixedAssets` aren't set. False by default.
     */
    canManageFixedAssets: boolean,
    /**
     * Whether the user may add fiscal years and change what an open one holds for its statements, like with
     * `bookkeeping.manage`, which the fiscal years and the VAT method show their button and their form by while
     * their `canManage` isn't set. False by default.
     */
    canManageFiscalYears: boolean,
    /**
     * Whether the user may post and reverse entries, like with `bookkeeping.post`, which the journal shows its buttons
     * by while its `canPost` isn't set, and the open questions about the VAT the answers about entries and invoices by
     * while their `canAnswer` isn't. False by default.
     */
    canPostEntries: boolean,
    /**
     * Loads the bank accounts of the app, which the posting rules map to an account of the books each, like those of
     * `BankService` of @service-soft/ngx-bank. Called in the injection context of the view that needs them, so it can
     * inject a service. Undefined by default, and the posting rules then don't show their bank accounts.
     */
    resolveBankAccounts: (() => Promise<BookkeepingBankAccountOption[]>) | undefined,
    /**
     * Loads the suppliers of the app, like the rows of its own supplier table, which the form of an expense then offers to
     * choose from. Called in the injection context of the form, so it can inject a service. Undefined by default, and the
     * user then types in the supplier of an expense.
     */
    resolveSuppliers: (() => Promise<BookkeepingSupplierOption[]>) | undefined,
    /**
     * Adds a supplier of the app, like in its dialog, from the form of an expense, which then chooses it. It starts with the
     * seller of the e-invoice the user chose, if any, and answers undefined when the user cancels. Called in the injection
     * context of the form. Undefined by default, and the form then offers no button for it.
     */
    addSupplier: ((seller: ExpenseSupplierModel | undefined) => Promise<BookkeepingSupplierOption | undefined>) | undefined,
    /**
     * The texts of the views.
     */
    labels: BookkeepingLabels,
    /**
     * The question before posting an entry proposed before closing.
     */
    postProposalConfirmDialogData: ConfirmDialogData,
    /**
     * The question before closing a fiscal year.
     */
    closeConfirmDialogData: ConfirmDialogData,
    /**
     * The question before recording an expense.
     */
    recordExpenseConfirmDialogData: ConfirmDialogData,
    /**
     * The question before deleting the draft of an expense.
     */
    deleteExpenseConfirmDialogData: ConfirmDialogData,
    /**
     * The question before removing a receipt from an entry.
     */
    removeEntryReceiptConfirmDialogData: ConfirmDialogData,
    /**
     * The question before deleting a notice of the tax office that posted nothing.
     */
    deleteAssessmentConfirmDialogData: ConfirmDialogData,
    /**
     * The question before posting an entry of the form, which is only reversed afterwards.
     */
    postEntryConfirmDialogData: ConfirmDialogData,
    /**
     * The question before deleting a fiscal year nothing is in yet.
     */
    deleteFiscalYearConfirmDialogData: ConfirmDialogData,
    /**
     * The question before undoing the disposal of a fixed asset.
     */
    undoFixedAssetDisposalConfirmDialogData: ConfirmDialogData,
    /**
     * The question before undoing a write-down or a write-up of a fixed asset.
     */
    undoFixedAssetValueChangeConfirmDialogData: ConfirmDialogData
};