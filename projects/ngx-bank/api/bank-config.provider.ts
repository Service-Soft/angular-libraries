import { inject, InjectionToken, Provider } from '@angular/core';
import { BankMatchTargetType } from 'zibri-contract';

import { BankConfigChanges } from './bank-config-changes.model';
import { BankConfig } from './bank-config.model';
import { BankLabelsChanges } from './bank-labels-changes.model';
import { BankLabels } from './bank-labels.model';
import { BankService } from './bank.service';

/**
 * The texts of the views when nothing changes them, as $localize, which an app translates like its own.
 * @returns The default labels.
 */
function getDefaultBankLabels(): BankLabels {
    return {
        common: {
            account: $localize`:@@ngx-bank.api.common.account:Account`,
            allAccounts: $localize`:@@ngx-bank.api.common.allAccounts:All accounts`,
            iban: $localize`:@@ngx-bank.api.common.iban:IBAN`,
            name: $localize`:@@ngx-bank.api.common.name:Name`,
            currency: $localize`:@@ngx-bank.api.common.currency:Currency`,
            bookingDate: $localize`:@@ngx-bank.api.common.bookingDate:Booking date`,
            valueDate: $localize`:@@ngx-bank.api.common.valueDate:Value date`,
            counterparty: $localize`:@@ngx-bank.api.common.counterparty:Counterparty`,
            counterpartyIban: $localize`:@@ngx-bank.api.common.counterpartyIban:IBAN of the counterparty`,
            remittanceInformation: $localize`:@@ngx-bank.api.common.remittanceInformation:Payment reference`,
            endToEndId: $localize`:@@ngx-bank.api.common.endToEndId:End-to-end reference`,
            bankReference: $localize`:@@ngx-bank.api.common.bankReference:Reference of the bank`,
            amount: $localize`:@@ngx-bank.api.common.amount:Amount`,
            creditNote: $localize`:@@ngx-bank.api.common.creditNote:Credit note`,
            openAmount: $localize`:@@ngx-bank.api.common.openAmount:Open`,
            period: $localize`:@@ngx-bank.api.common.period:Period`,
            periodStart: $localize`:@@ngx-bank.api.common.periodStart:From`,
            periodEnd: $localize`:@@ngx-bank.api.common.periodEnd:Until`,
            openingBalance: $localize`:@@ngx-bank.api.common.openingBalance:Opening balance`,
            closingBalance: $localize`:@@ngx-bank.api.common.closingBalance:Closing balance`,
            targetTypes: {
                [BankMatchTargetType.INVOICE]: $localize`:@@ngx-bank.api.common.targetTypes.invoice:Invoice`,
                [BankMatchTargetType.EXPENSE]: $localize`:@@ngx-bank.api.common.targetTypes.expense:Expense`,
                [BankMatchTargetType.ACCOUNT]: $localize`:@@ngx-bank.api.common.targetTypes.account:Account of the books`
            },
            loading: $localize`:@@ngx-bank.api.common.loading:Loading`,
            loadingFailed: $localize`:@@ngx-bank.api.common.loadingFailed:The bank data couldn't be loaded.`,
            requestFailed: $localize`:@@ngx-bank.api.common.requestFailed:The request couldn't be sent. Please try again.`,
            noAccounts: $localize`:@@ngx-bank.api.common.noAccounts:There is no bank account yet.`
        },
        accounts: {
            accounts: $localize`:@@ngx-bank.api.accounts.accounts:Bank accounts`,
            add: $localize`:@@ngx-bank.api.accounts.add:Add a bank account`,
            edit: $localize`:@@ngx-bank.api.accounts.edit:Change the bank account`,
            ibanHint: $localize`:@@ngx-bank.api.accounts.ibanHint:Like DE89 3704 0044 0532 0130 00`,
            invalidIban: $localize`:@@ngx-bank.api.accounts.invalidIban:This is no valid IBAN. Check it for a typing error.`,
            nameHint: $localize`:@@ngx-bank.api.accounts.nameHint:What you call the account, like "Business account"`,
            currencyHint: $localize`:@@ngx-bank.api.accounts.currencyHint:The code of its currency, like EUR`,
            status: $localize`:@@ngx-bank.api.accounts.status:Status`,
            closed: $localize`:@@ngx-bank.api.accounts.closed:Closed`,
            closedAt: $localize`:@@ngx-bank.api.accounts.closedAt:Closed on`,
            closedAtHint: $localize`:@@ngx-bank.api.accounts.closedAtHint:Empty while you use the account. A closed account keeps its statements.`
        },
        upload: {
            open: $localize`:@@ngx-bank.api.upload.open:Import a statement`,
            close: $localize`:@@ngx-bank.api.upload.close:Close`,
            accountFromFile: $localize`:@@ngx-bank.api.upload.accountFromFile:The account the file is of`,
            severalAccounts: $localize`:@@ngx-bank.api.upload.severalAccounts:Several accounts`,
            noAccountOfIban: iban => $localize`:@@ngx-bank.api.upload.noAccountOfIban:The file is of the IBAN ${iban}:iban:, which there is no bank account of. Add it under the accounts first.`,
            file: $localize`:@@ngx-bank.api.upload.file:CAMT.053 file`,
            fileHint: $localize`:@@ngx-bank.api.upload.fileHint:The statement export of your bank, an XML file`,
            import: $localize`:@@ngx-bank.api.upload.import:Import`,
            result: $localize`:@@ngx-bank.api.upload.result:Imported`,
            statementsImported: $localize`:@@ngx-bank.api.upload.statementsImported:New statements`,
            transactionsImported: $localize`:@@ngx-bank.api.upload.transactionsImported:New transactions`,
            statementsSkipped: $localize`:@@ngx-bank.api.upload.statementsSkipped:Statements imported before`,
            transactionsSkipped: $localize`:@@ngx-bank.api.upload.transactionsSkipped:Transactions imported before`,
            statements: $localize`:@@ngx-bank.api.upload.statements:Statements of the file`,
            nothingNew: $localize`:@@ngx-bank.api.upload.nothingNew:The file holds nothing that wasn't imported before.`,
            imported: $localize`:@@ngx-bank.api.upload.imported:The file was imported.`
        },
        statements: {
            statements: $localize`:@@ngx-bank.api.statements.statements:Statements`,
            statement: $localize`:@@ngx-bank.api.statements.statement:Statement`,
            importedAt: $localize`:@@ngx-bank.api.statements.importedAt:Imported`,
            format: $localize`:@@ngx-bank.api.statements.format:Format`,
            file: $localize`:@@ngx-bank.api.statements.file:File`,
            statementTitle: statement => $localize`:@@ngx-bank.api.statements.statementTitle:Statement ${statement}:statement:`,
            transactions: statement => $localize`:@@ngx-bank.api.statements.transactions:Transactions of statement ${statement}:statement:`,
            close: $localize`:@@ngx-bank.api.statements.close:Close`
        },
        transactions: {
            transactions: $localize`:@@ngx-bank.api.transactions.transactions:Transactions`,
            status: $localize`:@@ngx-bank.api.transactions.status:Status`,
            open: $localize`:@@ngx-bank.api.transactions.open:Open`,
            partlyMatched: $localize`:@@ngx-bank.api.transactions.partlyMatched:Partly matched`,
            matched: $localize`:@@ngx-bank.api.transactions.matched:Matched`,
            awaitingApproval: $localize`:@@ngx-bank.api.transactions.awaitingApproval:Awaiting approval`,
            transactionTitle: day => $localize`:@@ngx-bank.api.transactions.transactionTitle:Transaction of ${day}:day:`,
            close: $localize`:@@ngx-bank.api.transactions.close:Close`,
            matches: $localize`:@@ngx-bank.api.transactions.matches:Matches`,
            noMatches: $localize`:@@ngx-bank.api.transactions.noMatches:The transaction is not matched yet.`,
            difference: $localize`:@@ngx-bank.api.transactions.difference:Payment difference`,
            targetAmount: $localize`:@@ngx-bank.api.transactions.targetAmount:Paid of the expense`,
            instructedAmount: $localize`:@@ngx-bank.api.transactions.instructedAmount:Paid in another currency`,
            confirmedBy: (name, day) => $localize`:@@ngx-bank.api.transactions.confirmedBy:Confirmed by ${name}:name: on ${day}:day:`,
            reversal: $localize`:@@ngx-bank.api.transactions.reversal:Reversal`,
            reversed: $localize`:@@ngx-bank.api.transactions.reversed:Reversed`,
            reverse: $localize`:@@ngx-bank.api.transactions.reverse:Reverse`,
            reverseMatch: target => $localize`:@@ngx-bank.api.transactions.reverseMatch:Reverse the match with ${target}:target:`,
            document: $localize`:@@ngx-bank.api.transactions.document:Document`,
            documentOf: target => $localize`:@@ngx-bank.api.transactions.documentOf:Download the document of ${target}:target:`,
            reversedMatch: (targetType, target, amount) => $localize`:@@ngx-bank.api.transactions.reversedMatch:Reversed: ${targetType}:targetType: ${target}:target:, ${amount}:amount:`,
            matchReversed: target => $localize`:@@ngx-bank.api.transactions.matchReversed:The match with ${target}:target: was reversed.`
        },
        matching: {
            open: (open, amount) => $localize`:@@ngx-bank.api.matching.open:${open}:open: of ${amount}:amount: are open.`,
            matchedInFull: $localize`:@@ngx-bank.api.matching.matchedInFull:The transaction is matched in full.`,
            suggestions: $localize`:@@ngx-bank.api.matching.suggestions:Suggestions`,
            noSuggestions: $localize`:@@ngx-bank.api.matching.noSuggestions:No suggestion waits for a decision.`,
            score: score => $localize`:@@ngx-bank.api.matching.score:Score ${score}:score:`,
            reasons: $localize`:@@ngx-bank.api.matching.reasons:Why`,
            paymentDifference: $localize`:@@ngx-bank.api.matching.paymentDifference:Payment difference`,
            needsPerson: $localize`:@@ngx-bank.api.matching.needsPerson:Confirmed by a person`,
            needsPersonHint: $localize`:@@ngx-bank.api.matching.needsPersonHint:A match with an account of the books is never approved automatically.`,
            review: $localize`:@@ngx-bank.api.matching.review:Review`,
            reviewOf: summary => $localize`:@@ngx-bank.api.matching.reviewOf:Review: ${summary}:summary:`,
            closeReview: $localize`:@@ngx-bank.api.matching.closeReview:Close the review`,
            suggestAgain: $localize`:@@ngx-bank.api.matching.suggestAgain:Suggest matches again`,
            suggested: $localize`:@@ngx-bank.api.matching.suggested:The matches were suggested again.`,
            manual: $localize`:@@ngx-bank.api.matching.manual:Match by hand`,
            targetType: $localize`:@@ngx-bank.api.matching.targetType:Match with`,
            target: $localize`:@@ngx-bank.api.matching.target:Invoice, expense or account`,
            targetHint: $localize`:@@ngx-bank.api.matching.targetHint:Search by number or name`,
            amountHint: open => $localize`:@@ngx-bank.api.matching.amountHint:At most ${open}:open:, what of the transaction is open`,
            targetAmount: currency => $localize`:@@ngx-bank.api.matching.targetAmount:Paid of the expense, in ${currency}:currency:`,
            targetAmountHint: (amount, converted) => $localize`:@@ngx-bank.api.matching.targetAmountHint:At the rate the expense was recorded at, ${amount}:amount: are about ${converted}:converted:.`,
            vatKind: $localize`:@@ngx-bank.api.matching.vatKind:VAT of the payment`,
            vatProposed: $localize`:@@ngx-bank.api.matching.vatProposed:Filled in as for the last payment to this recipient on this account. Change it if this payment is for something else.`,
            vatNeedsExpense: $localize`:@@ngx-bank.api.matching.vatNeedsExpense:This payment needs an expense. Record its invoice as one, then choose "Expense" above.`,
            vatOfSale: $localize`:@@ngx-bank.api.matching.vatOfSale:Match the payment with its invoice or credit note instead. If there is none, match it with a clearing account. Then post an entry by hand that books the sale against that account and says what its VAT is.`,
            vatNeedsInvoice: $localize`:@@ngx-bank.api.matching.vatNeedsInvoice:This payment is for something sold. Match it with its invoice or a clearing account.`,
            reason: $localize`:@@ngx-bank.api.matching.reason:Reason`,
            reasonHint: $localize`:@@ngx-bank.api.matching.reasonHint:For the person who approves the match`,
            propose: $localize`:@@ngx-bank.api.matching.propose:Propose the match`,
            proposed: $localize`:@@ngx-bank.api.matching.proposed:The match was proposed. It is recorded once a person who confirms matches approves it.`
        },
        balances: {
            asOf: day => $localize`:@@ngx-bank.api.balances.asOf:as of ${day}:day:`,
            noStatement: $localize`:@@ngx-bank.api.balances.noStatement:No statement imported yet`
        }
    };
}

/**
 * The values of the bank when nothing changes them. Their texts are $localize, which an app translates like its own,
 * and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultBankConfig(): BankConfig {
    return {
        baseUrl: undefined,
        invoicingUrl: undefined,
        bookkeepingUrl: undefined,
        paths: {
            accounts: 'accounts',
            statements: 'statements',
            statementFile: 'file',
            transactions: 'transactions',
            transactionSuggestions: 'suggestions',
            matches: 'matches',
            suggestions: 'matches/suggestions',
            reversal: 'reversal',
            invoices: 'invoices',
            expenses: 'expenses',
            bookkeepingAccounts: 'accounts',
            vatPaymentQuestion: 'vat-payment-question',
            invoicePdf: 'pdf',
            expenseReceipts: 'expense-receipts',
            receiptFile: 'file'
        },
        pageSize: 20,
        // the parts of the date inputs of ui, so a day reads the same in a list as in an input.
        dateFormat: { year: 'numeric', month: '2-digit', day: '2-digit' },
        headingLevel: 2,
        transactionStatusFilter: [],
        compactTransactions: false,
        defaultCurrency: 'EUR',
        matchAction: 'bank.match',
        matchReasons: {
            INVOICE_NUMBER: $localize`:@@ngx-bank.api.matchReasons.invoiceNumber:The payer names the invoice number`,
            DOCUMENT_NUMBER: $localize`:@@ngx-bank.api.matchReasons.documentNumber:The payment names the document number of the expense`,
            AMOUNT: $localize`:@@ngx-bank.api.matchReasons.amount:The amount is what is open`,
            CONVERTED_AMOUNT: $localize`:@@ngx-bank.api.matchReasons.convertedAmount:The amount is about what is open of the expense, at the rate it was recorded at`,
            COUNTERPARTY_NAME: $localize`:@@ngx-bank.api.matchReasons.counterpartyName:The counterparty has the name of the recipient or supplier`,
            COUNTERPARTY_IBAN: $localize`:@@ngx-bank.api.matchReasons.counterpartyIban:The account of the payer paid the recipient before`,
            ACCOUNT_RULE: $localize`:@@ngx-bank.api.matchReasons.accountRule:A rule of the books names the counterparty or the text`
        },
        labels: getDefaultBankLabels(),
        reverseMatchConfirmDialogData: {
            title: $localize`:@@ngx-bank.api.reverseMatchConfirmDialogData.title:Reverse this match?`,
            paragraphs: [$localize`:@@ngx-bank.api.reverseMatchConfirmDialogData.paragraphs:What it matched is open again on both sides, and is suggested again. The match itself is kept, and a reversal is recorded next to it. This can't be undone.`],
            confirmButtonLabel: $localize`:@@ngx-bank.api.reverseMatchConfirmDialogData.confirmButtonLabel:Reverse`,
            cancelButtonLabel: $localize`:@@ngx-bank.api.reverseMatchConfirmDialogData.cancelButtonLabel:Cancel`,
            confirmButtonColor: 'error'
        }
    };
}

/**
 * Merges the labels to change into the ones of the parent, view by view.
 * @param parent - The labels of the parent injector.
 * @param changes - The labels to change.
 * @returns The merged labels.
 */
function mergeLabels(parent: BankLabels, changes: BankLabelsChanges | undefined): BankLabels {
    return {
        common: { ...parent.common, ...changes?.common },
        accounts: { ...parent.accounts, ...changes?.accounts },
        upload: { ...parent.upload, ...changes?.upload },
        statements: { ...parent.statements, ...changes?.statements },
        transactions: { ...parent.transactions, ...changes?.transactions },
        matching: { ...parent.matching, ...changes?.matching },
        balances: { ...parent.balances, ...changes?.balances }
    };
}

/**
 * Where the bank accounts are, and the values their views use, below this injector. Change them with
 * provideBankConfig.
 */
export const BANK_CONFIG: InjectionToken<BankConfig> = new InjectionToken<BankConfig>(
    'BANK_CONFIG',
    { providedIn: 'root', factory: () => getDefaultBankConfig() }
);

/**
 * Sets where the bank accounts are, `{ baseUrl }`, and changes the values their views use, like the labels to translate
 * them. Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector, including single paths, labels and texts of the dialog. It
 * provides the BankService there as well, which reads it.
 * @param config - The values to change.
 * @returns The providers of BANK_CONFIG and of the BankService.
 */
export function provideBankConfig(config: BankConfigChanges): Provider[] {
    return [
        {
            provide: BANK_CONFIG,
            useFactory: (): BankConfig => {
                const parent: BankConfig = inject(BANK_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultBankConfig();
                return {
                    ...parent,
                    ...config,
                    baseUrl: config.baseUrl ?? parent.baseUrl,
                    invoicingUrl: config.invoicingUrl ?? parent.invoicingUrl,
                    bookkeepingUrl: config.bookkeepingUrl ?? parent.bookkeepingUrl,
                    paths: { ...parent.paths, ...config.paths },
                    labels: mergeLabels(parent.labels, config.labels),
                    reverseMatchConfirmDialogData: { ...parent.reverseMatchConfirmDialogData, ...config.reverseMatchConfirmDialogData }
                };
            }
        },
        // the BankService of the root would only know the config of the root. It sends the matches to approve with the
        // ApprovalRequestService of where it is, so provideApprovalRequestsConfig goes beside it.
        BankService
    ];
}