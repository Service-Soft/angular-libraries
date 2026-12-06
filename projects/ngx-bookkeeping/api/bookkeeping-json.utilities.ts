import { BookkeepingAccountModel, BookkeepingClosingProposalModel, BookkeepingLedgerReportModel, BookkeepingSettingsModel, BookkeepingStatementModel, BookkeepingTrialBalanceModel, ExpenseModel, FiscalYearClosingResultModel, FiscalYearModel, FiscalYearReopeningResultModel, JournalEntryDetailsModel } from 'zibri-contract';

/**
 * The models of the api as json answers them: its dates arrive as the strings of json, which the models of
 * zibri-contract declare as Date. Each turns them into Date again. Only used by the BookkeepingService.
 */
export abstract class BookkeepingJsonUtilities {
    /**
     * Turns the dates of the settings into Date.
     * @param settings - The settings, as json answers them.
     * @returns The settings with Date.
     */
    static toSettings(settings: BookkeepingSettingsModel): BookkeepingSettingsModel {
        return {
            ...settings,
            legalForms: settings.legalForms.map(legalForm => ({ ...legalForm, validFrom: new Date(legalForm.validFrom) }))
        };
    }

    /**
     * Turns the dates of an account into Date.
     * @param account - The account, as json answers it.
     * @returns The account with Date.
     */
    static toAccount(account: BookkeepingAccountModel): BookkeepingAccountModel {
        return { ...account, closedAt: this.toOptionalDate(account.closedAt) };
    }

    /**
     * Turns the dates of a fiscal year into Date.
     * @param fiscalYear - The fiscal year, as json answers it.
     * @returns The fiscal year with Date.
     */
    static toFiscalYear(fiscalYear: FiscalYearModel): FiscalYearModel {
        return {
            ...fiscalYear,
            start: new Date(fiscalYear.start),
            end: new Date(fiscalYear.end),
            closedAt: this.toOptionalDate(fiscalYear.closedAt)
        };
    }

    /**
     * Turns the dates of an entry and its lines into Date.
     * @param details - The entry with its lines, as json answers it.
     * @returns The entry with Date.
     */
    static toEntryDetails(details: JournalEntryDetailsModel): JournalEntryDetailsModel {
        const { entry, lines } = details;
        return {
            ...details,
            entry: {
                ...entry,
                retainUntil: new Date(entry.retainUntil),
                documentDate: new Date(entry.documentDate),
                postingDate: new Date(entry.postingDate),
                postedAt: new Date(entry.postedAt)
            },
            lines: lines.map(line => ({ ...line, retainUntil: new Date(line.retainUntil) }))
        };
    }

    /**
     * Turns the dates of a ledger into Date.
     * @param ledger - The ledger, as json answers it.
     * @returns The ledger with Date.
     */
    static toLedger(ledger: BookkeepingLedgerReportModel): BookkeepingLedgerReportModel {
        return {
            ...ledger,
            account: this.toAccount(ledger.account),
            from: new Date(ledger.from),
            until: new Date(ledger.until),
            lines: ledger.lines.map(line => ({
                ...line,
                postingDate: new Date(line.postingDate),
                documentDate: new Date(line.documentDate)
            }))
        };
    }

    /**
     * Turns the dates of a trial balance into Date.
     * @param trialBalance - The trial balance, as json answers it.
     * @returns The trial balance with Date.
     */
    static toTrialBalance(trialBalance: BookkeepingTrialBalanceModel): BookkeepingTrialBalanceModel {
        return {
            ...trialBalance,
            start: new Date(trialBalance.start),
            until: new Date(trialBalance.until),
            rows: trialBalance.rows.map(row => ({ ...row, account: this.toAccount(row.account) }))
        };
    }

    /**
     * Turns the dates of a statement into Date.
     * @param statement - The balance sheet or income statement, as json answers it.
     * @returns The statement with Date.
     */
    static toStatement(statement: BookkeepingStatementModel): BookkeepingStatementModel {
        return {
            ...statement,
            start: new Date(statement.start),
            end: new Date(statement.end),
            previousEnd: statement.previousEnd == undefined ? statement.previousEnd : new Date(statement.previousEnd)
        };
    }

    /**
     * Turns the dates of a proposed entry into Date.
     * @param proposal - The proposal, as json answers it.
     * @returns The proposal with Date.
     */
    static toClosingProposal(proposal: BookkeepingClosingProposalModel): BookkeepingClosingProposalModel {
        return {
            ...proposal,
            entry: {
                ...proposal.entry,
                documentDate: new Date(proposal.entry.documentDate),
                postingDate: new Date(proposal.entry.postingDate)
            }
        };
    }

    /**
     * Turns the dates of what closing a fiscal year posted into Date.
     * @param result - The result, as json answers it.
     * @returns The result with Date.
     */
    static toClosingResult(result: FiscalYearClosingResultModel): FiscalYearClosingResultModel {
        return {
            fiscalYear: this.toFiscalYear(result.fiscalYear),
            nextFiscalYear: this.toFiscalYear(result.nextFiscalYear),
            closingEntry: result.closingEntry == undefined ? result.closingEntry : this.toEntryDetails(result.closingEntry),
            openingEntry: result.openingEntry == undefined ? result.openingEntry : this.toEntryDetails(result.openingEntry)
        };
    }

    /**
     * Turns the dates of what reopening a fiscal year posted into Date.
     * @param result - The result, as json answers it.
     * @returns The result with Date.
     */
    static toReopeningResult(result: FiscalYearReopeningResultModel): FiscalYearReopeningResultModel {
        return {
            fiscalYear: this.toFiscalYear(result.fiscalYear),
            nextFiscalYear: result.nextFiscalYear == undefined ? result.nextFiscalYear : this.toFiscalYear(result.nextFiscalYear),
            closingReversal: result.closingReversal == undefined ? result.closingReversal : this.toEntryDetails(result.closingReversal),
            openingReversal: result.openingReversal == undefined ? result.openingReversal : this.toEntryDetails(result.openingReversal)
        };
    }

    /**
     * Turns the dates of an expense into Date.
     * @param expense - The expense, as json answers it.
     * @returns The expense with Date.
     */
    static toExpense(expense: ExpenseModel): ExpenseModel {
        return {
            ...expense,
            documentDate: new Date(expense.documentDate),
            dueDate: this.toOptionalDate(expense.dueDate),
            recordedAt: this.toOptionalDate(expense.recordedAt)
        };
    }

    // null and absent stay as they are, as the models tell them apart.
    private static toOptionalDate(date: Date | null | undefined): Date | null | undefined {
        return date == undefined ? date : new Date(date);
    }
}