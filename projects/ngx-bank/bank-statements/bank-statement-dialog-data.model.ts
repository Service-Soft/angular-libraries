import { BankAccountModel } from 'zibri-contract';

import { BankStatement } from './bank-statement.entity';

/**
 * What the dialog of a statement shows.
 */
export type BankStatementDialogData = {
    /**
     * The statement.
     */
    statement: BankStatement,
    /**
     * The account it is of, undefined while the accounts aren't loaded.
     */
    account: BankAccountModel | undefined
};