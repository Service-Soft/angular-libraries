import { BankAccountsLabels } from './bank-accounts-labels.model';
import { BankBalancesLabels } from './bank-balances-labels.model';
import { BankCommonLabels } from './bank-common-labels.model';
import { BankMatchingLabels } from './bank-matching-labels.model';
import { BankStatementUploadLabels } from './bank-statement-upload-labels.model';
import { BankStatementsLabels } from './bank-statements-labels.model';
import { BankTransactionsLabels } from './bank-transactions-labels.model';

/**
 * The texts of the views of the bank, to translate them, by the view that shows them.
 */
export type BankLabels = {
    /**
     * The texts several views show.
     */
    common: BankCommonLabels,
    /**
     * The texts of the bank accounts.
     */
    accounts: BankAccountsLabels,
    /**
     * The texts of the upload of a statement.
     */
    upload: BankStatementUploadLabels,
    /**
     * The texts of the statements.
     */
    statements: BankStatementsLabels,
    /**
     * The texts of the transactions.
     */
    transactions: BankTransactionsLabels,
    /**
     * The texts of matching a transaction.
     */
    matching: BankMatchingLabels,
    /**
     * The texts of the balances of the accounts.
     */
    balances: BankBalancesLabels
};