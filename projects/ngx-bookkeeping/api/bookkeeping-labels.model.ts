import { BookkeepingAnnualStatementLabels } from './bookkeeping-annual-statement-labels.model';
import { BookkeepingAssessmentLabels } from './bookkeeping-assessment-labels.model';
import { BookkeepingCommonLabels } from './bookkeeping-common-labels.model';
import { BookkeepingEntryFormLabels } from './bookkeeping-entry-form-labels.model';
import { BookkeepingExpensesLabels } from './bookkeeping-expenses-labels.model';
import { BookkeepingFillInLabels } from './bookkeeping-fill-in-labels.model';
import { BookkeepingFiscalYearsLabels } from './bookkeeping-fiscal-years-labels.model';
import { BookkeepingFixedAssetsLabels } from './bookkeeping-fixed-assets-labels.model';
import { BookkeepingHgbDisclosureLabels } from './bookkeeping-hgb-disclosure-labels.model';
import { BookkeepingInputTaxObjectsLabels } from './bookkeeping-input-tax-objects-labels.model';
import { BookkeepingJournalLabels } from './bookkeeping-journal-labels.model';
import { BookkeepingLedgerLabels } from './bookkeeping-ledger-labels.model';
import { BookkeepingObligationsLabels } from './bookkeeping-obligations-labels.model';
import { BookkeepingOverviewLabels } from './bookkeeping-overview-labels.model';
import { BookkeepingStatementLabels } from './bookkeeping-statement-labels.model';
import { BookkeepingTrialBalanceLabels } from './bookkeeping-trial-balance-labels.model';
import { BookkeepingVatInvoiceCorrectionLabels } from './bookkeeping-vat-invoice-correction-labels.model';
import { BookkeepingVatLabels } from './bookkeeping-vat-labels.model';
import { BookkeepingWarningsLabels } from './bookkeeping-warnings-labels.model';

/**
 * The texts of the views of the books, to translate them, by the view that shows them.
 */
export type BookkeepingLabels = {
    /**
     * The texts several views show.
     */
    common: BookkeepingCommonLabels,
    /**
     * The texts of the journal.
     */
    journal: BookkeepingJournalLabels,
    /**
     * The texts of the form that posts an entry.
     */
    entryForm: BookkeepingEntryFormLabels,
    /**
     * The texts of the ledger.
     */
    ledger: BookkeepingLedgerLabels,
    /**
     * The texts of the trial balance.
     */
    trialBalance: BookkeepingTrialBalanceLabels,
    /**
     * The texts of the balance sheet and the income statement.
     */
    statements: BookkeepingStatementLabels,
    /**
     * The texts of the fiscal years.
     */
    fiscalYears: BookkeepingFiscalYearsLabels,
    /**
     * The texts of the annual statement.
     */
    annualStatement: BookkeepingAnnualStatementLabels,
    /**
     * The texts of what is due during a fiscal year, of `@service-soft/ngx-bookkeeping/period-obligations`.
     */
    obligations: BookkeepingObligationsLabels,
    /**
     * The texts of the expenses and of the form of an expense.
     */
    expenses: BookkeepingExpensesLabels,
    /**
     * The texts of the fixed assets, of `@service-soft/ngx-bookkeeping/fixed-assets`, and of the action of an expense
     * that records one.
     */
    fixedAssets: BookkeepingFixedAssetsLabels,
    /**
     * The texts of the dialog of the disclosure to the company register, of
     * `@service-soft/ngx-bookkeeping/hgb-disclosure-action`.
     */
    hgbDisclosure: BookkeepingHgbDisclosureLabels,
    /**
     * The texts of the guide to filling in the forms of an obligation by hand, which the annual statement opens.
     */
    fillIn: BookkeepingFillInLabels,
    /**
     * The texts of the dialog that records a notice of the tax office for an obligation, which the annual statement opens.
     */
    assessment: BookkeepingAssessmentLabels,
    /**
     * The texts of the warnings of the books, of `@service-soft/ngx-bookkeeping/warnings`.
     */
    warnings: BookkeepingWarningsLabels,
    /**
     * The texts of the overview of the books, of `@service-soft/ngx-bookkeeping/overview`.
     */
    overview: BookkeepingOverviewLabels,
    /**
     * The VAT method of the books and the open questions about their VAT.
     */
    vat: BookkeepingVatLabels,
    /**
     * The dialog that corrects an invoice which states its VAT wrongly.
     */
    vatInvoiceCorrection: BookkeepingVatInvoiceCorrectionLabels,
    /**
     * The list of what the input tax is corrected of.
     */
    inputTaxObjects: BookkeepingInputTaxObjectsLabels
};