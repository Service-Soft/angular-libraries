import { BookkeepingCommonLabels } from './bookkeeping-common-labels.model';
import { BookkeepingEntryFormLabels } from './bookkeeping-entry-form-labels.model';
import { BookkeepingExpensesLabels } from './bookkeeping-expenses-labels.model';
import { BookkeepingFiscalYearsLabels } from './bookkeeping-fiscal-years-labels.model';
import { BookkeepingJournalLabels } from './bookkeeping-journal-labels.model';
import { BookkeepingLedgerLabels } from './bookkeeping-ledger-labels.model';
import { BookkeepingStatementLabels } from './bookkeeping-statement-labels.model';
import { BookkeepingTrialBalanceLabels } from './bookkeeping-trial-balance-labels.model';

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
     * The texts of the expenses and of the form of an expense.
     */
    expenses: BookkeepingExpensesLabels
};