import { BankAccountModel, BankMatchModel, BankStatementImportModel, BankStatementModel, BankTransactionDetailsModel, BankTransactionModel } from 'zibri-contract';

/**
 * The models of the api as json answers them: its dates arrive as the strings of json, which the models of
 * zibri-contract declare as Date. Each turns them into Date again. Only used by the BankService.
 */
export abstract class BankJsonUtilities {
    /**
     * Turns when an account was closed into Date.
     * @param account - The account, as json answers it.
     * @returns The account with Date, or null while it is in use.
     */
    static toAccount(account: BankAccountModel): BankAccountModel {
        // eslint-disable-next-line unicorn/no-null -- an account in use is closed at null, as the api answers it
        return { ...account, closedAt: account.closedAt == undefined ? null : new Date(account.closedAt) };
    }

    /**
     * Turns the dates of a statement into Date.
     * @param statement - The statement, as json answers it.
     * @returns The statement with Date.
     */
    static toStatement(statement: BankStatementModel): BankStatementModel {
        return {
            ...statement,
            retainUntil: new Date(statement.retainUntil),
            issuedAt: new Date(statement.issuedAt),
            periodStart: new Date(statement.periodStart),
            periodEnd: new Date(statement.periodEnd),
            openingBalanceDate: new Date(statement.openingBalanceDate),
            closingBalanceDate: new Date(statement.closingBalanceDate),
            importedAt: new Date(statement.importedAt)
        };
    }

    /**
     * Turns the dates of what an import stored into Date.
     * @param result - The result of the import, as json answers it.
     * @returns The result with Date.
     */
    static toImport(result: BankStatementImportModel): BankStatementImportModel {
        return { ...result, statements: result.statements.map(statement => this.toStatement(statement)) };
    }

    /**
     * Turns the dates of a transaction into Date.
     * @param transaction - The transaction, as json answers it.
     * @returns The transaction with Date.
     */
    static toTransaction(transaction: BankTransactionModel): BankTransactionModel {
        return {
            ...transaction,
            bookingDate: new Date(transaction.bookingDate),
            // null and absent stay as they are, as the model tells them apart.
            valueDate: transaction.valueDate == undefined ? transaction.valueDate : new Date(transaction.valueDate)
        };
    }

    /**
     * Turns the dates of a transaction with what of it is open into Date.
     * @param details - The transaction with what of it is open, as json answers it.
     * @returns The transaction with Date.
     */
    static toTransactionDetails(details: BankTransactionDetailsModel): BankTransactionDetailsModel {
        return { ...details, transaction: this.toTransaction(details.transaction) };
    }

    /**
     * Turns the dates of a match into Date.
     * @param match - The match, as json answers it.
     * @returns The match with Date.
     */
    static toMatch(match: BankMatchModel): BankMatchModel {
        return { ...match, confirmedAt: new Date(match.confirmedAt) };
    }
}