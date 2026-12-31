import { BookkeepingAccountModel, BookkeepingClosingProposalModel, BookkeepingLedgerReportModel, BookkeepingMonthlyResultsModel, BookkeepingSettingsModel, BookkeepingStatementModel, BookkeepingTrialBalanceModel, ExchangeRateModel, ExpenseModel, FiscalYearClosingResultModel, FiscalYearModel, FiscalYearReopeningResultModel, FixedAssetDetailsModel, FixedAssetValueChangeModel, InputTaxObjectDetailsModel, InputTaxObjectModel, InvoiceModel, JournalEntryDetailsModel, VatInvoiceKindsModel, VatMethodOfferModel, VatMethodPreviewModel, VatNumberCheckDetailsModel, VatPaymentAccountsModel, VatReplacementModel, VatSaleNumberModel } from 'zibri-contract';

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
            legalForms: settings.legalForms.map(legalForm => ({ ...legalForm, validFrom: new Date(legalForm.validFrom) })),
            // absent from an api without VAT methods
            ...settings.vatMethods == undefined
                ? {}
                : { vatMethods: settings.vatMethods.map(method => ({ ...method, validFrom: new Date(method.validFrom) })) }
        };
    }

    /**
     * Turns the dates of what choosing a VAT method would do into Date.
     * @param preview - The preview, as json answers it.
     * @returns The preview with Date.
     */
    static toVatMethodPreview(preview: VatMethodPreviewModel): VatMethodPreviewModel {
        return { ...preview, months: preview.months.map(month => ({ ...month, month: new Date(month.month) })) };
    }

    /**
     * Turns the dates of what an invoice replaces into Date.
     * @param replacement - The replacement, as json answers it.
     * @returns The replacement with Date.
     */
    static toVatReplacement(replacement: VatReplacementModel): VatReplacementModel {
        return { ...replacement, confirmedAt: new Date(replacement.confirmedAt) };
    }

    /**
     * Turns the dates of what was sold with an invoice into Date.
     * @param kinds - What was sold, as json answers it.
     * @returns What was sold with Date.
     */
    static toVatInvoiceKinds(kinds: VatInvoiceKindsModel): VatInvoiceKindsModel {
        return { ...kinds, confirmedAt: new Date(kinds.confirmedAt) };
    }

    /**
     * Turns the dates of a VAT ID that was told later into Date.
     * @param number - The VAT ID, as json answers it.
     * @returns The VAT ID with Date.
     */
    static toVatSaleNumber(number: VatSaleNumberModel): VatSaleNumberModel {
        return { ...number, confirmedAt: new Date(number.confirmedAt) };
    }

    /**
     * Turns the dates of the check of a VAT ID into Date.
     * @param check - The check, as json answers it.
     * @returns The check with Date.
     */
    static toVatNumberCheck(check: VatNumberCheckDetailsModel): VatNumberCheckDetailsModel {
        return {
            ...check,
            checkedAt: new Date(check.checkedAt),
            neededOn: this.toOptionalDate(check.neededOn),
            validFrom: this.toOptionalDate(check.validFrom),
            validUntil: this.toOptionalDate(check.validUntil)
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
            closedAt: this.toOptionalDate(fiscalYear.closedAt),
            annualStatementStartedAt: this.toOptionalDate(fiscalYear.annualStatementStartedAt)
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
                performanceStart: this.toOptionalDate(entry.performanceStart),
                performanceEnd: this.toOptionalDate(entry.performanceEnd),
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
     * Turns the dates of the results of the months of a fiscal year into Date.
     * @param results - The results, as json answers them.
     * @returns The results with Date.
     */
    static toMonthlyResults(results: BookkeepingMonthlyResultsModel): BookkeepingMonthlyResultsModel {
        return { ...results, months: results.months.map(month => ({ ...month, from: new Date(month.from), until: new Date(month.until) })) };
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
                postingDate: new Date(proposal.entry.postingDate),
                performanceStart: this.toOptionalDate(proposal.entry.performanceStart),
                performanceEnd: this.toOptionalDate(proposal.entry.performanceEnd)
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
            openingEntry: result.openingEntry == undefined ? result.openingEntry : this.toEntryDetails(result.openingEntry),
            accrualReleaseEntry: result.accrualReleaseEntry == undefined
                ? result.accrualReleaseEntry
                : this.toEntryDetails(result.accrualReleaseEntry)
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
            performanceStart: this.toOptionalDate(expense.performanceStart),
            performanceEnd: this.toOptionalDate(expense.performanceEnd),
            receivedOn: this.toOptionalDate(expense.receivedOn),
            recordedAt: this.toOptionalDate(expense.recordedAt),
            ...expense.exchange == undefined
                ? {}
                : {
                    exchange: {
                        ...expense.exchange,
                        ratedOn: this.toOptionalDate(expense.exchange.ratedOn),
                        vatRates: expense.exchange.vatRates.map(vatRate => ({ ...vatRate, month: new Date(vatRate.month) }))
                    }
                }
        };
    }

    /**
     * Turns the first day of the books into a Date, by which opening balances are known.
     * @param accounts - The accounts something bought is asked by, as json answers them.
     * @returns The accounts with a Date.
     */
    static toVatPaymentAccounts(accounts: VatPaymentAccountsModel): VatPaymentAccountsModel {
        const { openingBalances } = accounts;
        return openingBalances == undefined
            ? accounts
            : { ...accounts, openingBalances: { ...openingBalances, day: new Date(openingBalances.day) } };
    }

    /**
     * Turns the day of an exchange rate into a Date.
     * @param rate - The rate, as json answers it.
     * @returns The rate with a Date.
     */
    static toExchangeRate(rate: ExchangeRateModel): ExchangeRateModel {
        // eslint-disable-next-line unicorn/no-null -- the api answers null for a currency without a rate
        return { ...rate, ratedOn: rate.ratedOn == undefined ? null : new Date(rate.ratedOn) };
    }

    /**
     * Turns the dates of a fixed asset into Date.
     * @param asset - The asset, as json answers it.
     * @returns The asset with Date.
     */
    static toFixedAsset(asset: FixedAssetDetailsModel): FixedAssetDetailsModel {
        return {
            ...asset,
            acquisitionDate: new Date(asset.acquisitionDate),
            disposalDate: this.toOptionalDate(asset.disposalDate)
        };
    }

    /**
     * Turns the dates of a write-down or a write-up of a fixed asset into Date.
     * @param change - The change, as json answers it.
     * @returns The change with Date.
     */
    static toFixedAssetValueChange(change: FixedAssetValueChangeModel): FixedAssetValueChangeModel {
        return {
            ...change,
            date: new Date(change.date),
            spreadFrom: this.toOptionalDate(change.spreadFrom),
            cancelledAt: this.toOptionalDate(change.cancelledAt)
        };
    }

    /**
     * Turns the days of a change of the VAT method into Date.
     * @param offer - The change, as json answers it.
     * @returns The change with Date.
     */
    static toVatMethodOffer(offer: VatMethodOfferModel): VatMethodOfferModel {
        // eslint-disable-next-line unicorn/no-null -- the api answers null for a method that doesn't bind the company
        return { ...offer, validFrom: new Date(offer.validFrom), boundUntil: offer.boundUntil == undefined ? null : new Date(offer.boundUntil) };
    }

    /**
     * Turns the dates of an invoice into Date.
     * @param invoice - The invoice, as json answers it.
     * @returns The invoice with Date.
     */
    static toInvoice(invoice: InvoiceModel): InvoiceModel {
        return {
            ...invoice,
            date: new Date(invoice.date),
            performanceDate: new Date(invoice.performanceDate),
            dueDate: new Date(invoice.dueDate),
            issuedAt: this.toOptionalDate(invoice.issuedAt),
            ...invoice.performancePeriod == undefined
                ? {}
                : { performancePeriod: { start: new Date(invoice.performancePeriod.start), end: new Date(invoice.performancePeriod.end) } },
            ...invoice.precedingInvoices == undefined
                ? {}
                : { precedingInvoices: invoice.precedingInvoices.map(reference => ({ ...reference, date: new Date(reference.date) })) },
            ...invoice.replacedInvoices == undefined
                ? {}
                : { replacedInvoices: invoice.replacedInvoices.map(reference => ({ ...reference, date: new Date(reference.date) })) }
        };
    }

    /**
     * Turns the days of something whose input tax is corrected into Date.
     * @param object - The object or its proposal, as json answers it.
     * @returns The same with Date.
     */
    static toInputTaxObject<T extends Pick<InputTaxObjectModel, 'firstUsedOn' | 'leftOn'>>(object: T): T {
        return { ...object, firstUsedOn: this.toOptionalDate(object.firstUsedOn), leftOn: this.toOptionalDate(object.leftOn) };
    }

    /**
     * Turns the days of something whose input tax is corrected, and those of its corrections, into Date.
     * @param details - The object with its corrections, as json answers it.
     * @returns The same with Date.
     */
    static toInputTaxObjectDetails(details: InputTaxObjectDetailsModel): InputTaxObjectDetailsModel {
        return {
            ...this.toInputTaxObject(details),
            // eslint-disable-next-line unicorn/no-null -- the api answers null for a day there is none of
            goneOn: details.goneOn == undefined ? null : new Date(details.goneOn),
            // eslint-disable-next-line unicorn/no-null -- the same
            correctedUntil: details.correctedUntil == undefined ? null : new Date(details.correctedUntil),
            corrections: details.corrections.map(correction => ({ ...correction, owedOn: new Date(correction.owedOn) }))
        };
    }

    // null and absent stay as they are, as the models tell them apart.
    private static toOptionalDate(date: Date | null | undefined): Date | null | undefined {
        return date == undefined ? date : new Date(date);
    }
}