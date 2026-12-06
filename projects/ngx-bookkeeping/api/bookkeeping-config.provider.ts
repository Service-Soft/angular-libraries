import { inject, InjectionToken, Provider } from '@angular/core';

import { BookkeepingConfigChanges } from './bookkeeping-config-changes.model';
import { BookkeepingConfig } from './bookkeeping-config.model';
import { BookkeepingLabelsChanges } from './bookkeeping-labels-changes.model';
import { BookkeepingLabels } from './bookkeeping-labels.model';

/**
 * The texts of the views when nothing changes them, as $localize, which an app translates like its own.
 * @returns The default labels.
 */
function getDefaultBookkeepingLabels(): BookkeepingLabels {
    return {
        common: {
            fiscalYear: $localize`:@@ngx-bookkeeping.api.common.fiscalYear:Fiscal year`,
            period: $localize`:@@ngx-bookkeeping.api.common.period:Period`,
            periodStart: $localize`:@@ngx-bookkeeping.api.common.periodStart:From`,
            periodEnd: $localize`:@@ngx-bookkeeping.api.common.periodEnd:Until`,
            periodHint: $localize`:@@ngx-bookkeeping.api.common.periodHint:The whole fiscal year when empty`,
            account: $localize`:@@ngx-bookkeeping.api.common.account:Account`,
            debit: $localize`:@@ngx-bookkeeping.api.common.debit:Debit`,
            credit: $localize`:@@ngx-bookkeeping.api.common.credit:Credit`,
            balance: $localize`:@@ngx-bookkeeping.api.common.balance:Balance`,
            debitSide: $localize`:@@ngx-bookkeeping.api.common.debitSide:Dr`,
            creditSide: $localize`:@@ngx-bookkeeping.api.common.creditSide:Cr`,
            total: $localize`:@@ngx-bookkeeping.api.common.total:Total`,
            postingDate: $localize`:@@ngx-bookkeeping.api.common.postingDate:Posting date`,
            documentDate: $localize`:@@ngx-bookkeeping.api.common.documentDate:Document date`,
            documentReference: $localize`:@@ngx-bookkeeping.api.common.documentReference:Document number`,
            text: $localize`:@@ngx-bookkeeping.api.common.text:Text`,
            entry: $localize`:@@ngx-bookkeeping.api.common.entry:Entry`,
            entryNumber: sequence => $localize`:@@ngx-bookkeeping.api.common.entryNumber:Entry ${sequence}:sequence:`,
            downloadPdf: $localize`:@@ngx-bookkeeping.api.common.downloadPdf:Download as PDF`,
            downloadFailed: $localize`:@@ngx-bookkeeping.api.common.downloadFailed:The file couldn't be downloaded. Please try again.`,
            loading: $localize`:@@ngx-bookkeeping.api.common.loading:Loading the books`,
            loadingFailed: $localize`:@@ngx-bookkeeping.api.common.loadingFailed:The books couldn't be loaded.`,
            noFiscalYears: $localize`:@@ngx-bookkeeping.api.common.noFiscalYears:The books have no fiscal year yet.`,
            requestFailed: $localize`:@@ngx-bookkeeping.api.common.requestFailed:The request couldn't be sent. Please try again.`,
            cancel: $localize`:@@ngx-bookkeeping.api.common.cancel:Cancel`
        },
        journal: {
            allAccounts: $localize`:@@ngx-bookkeeping.api.journal.allAccounts:All accounts`,
            noEntries: $localize`:@@ngx-bookkeeping.api.journal.noEntries:No entry matches the filters.`,
            pages: $localize`:@@ngx-bookkeeping.api.journal.pages:Pages of the journal`,
            lines: sequence => $localize`:@@ngx-bookkeeping.api.journal.lines:Lines of entry ${sequence}:sequence:`,
            totalDebit: $localize`:@@ngx-bookkeeping.api.journal.totalDebit:Debits of the period`,
            totalCredit: $localize`:@@ngx-bookkeeping.api.journal.totalCredit:Credits of the period`,
            reverse: $localize`:@@ngx-bookkeeping.api.journal.reverse:Reverse`,
            reverseEntry: sequence => $localize`:@@ngx-bookkeeping.api.journal.reverseEntry:Reverse entry ${sequence}:sequence:`,
            reversalOf: sequence => $localize`:@@ngx-bookkeeping.api.journal.reversalOf:Reverses entry ${sequence}:sequence:`,
            reversal: $localize`:@@ngx-bookkeeping.api.journal.reversal:Reversal`,
            reversedBy: sequence => $localize`:@@ngx-bookkeeping.api.journal.reversedBy:Reversed by entry ${sequence}:sequence:`,
            reversedEntry: $localize`:@@ngx-bookkeeping.api.journal.reversedEntry:Reversed`,
            reversed: (sequence, reversal) => {
                return $localize`:@@ngx-bookkeeping.api.journal.reversed:Entry ${sequence}:sequence: was reversed by entry ${reversal}:reversal:.`;
            },
            reversalTitle: sequence => $localize`:@@ngx-bookkeeping.api.journal.reversalTitle:Reverse entry ${sequence}:sequence:?`,
            reversalText: $localize`:@@ngx-bookkeeping.api.journal.reversalText:The reversal posts the lines of the entry with debit and credit swapped. The entry itself stays in the journal as it is. This can't be undone.`,
            reversalPostingDate: $localize`:@@ngx-bookkeeping.api.journal.reversalPostingDate:Posting date of the reversal`,
            reversalPostingDateHint: $localize`:@@ngx-bookkeeping.api.journal.reversalPostingDateHint:A day of an open fiscal year`,
            reversalReason: $localize`:@@ngx-bookkeeping.api.journal.reversalReason:Reason`,
            reversalReasonHint: $localize`:@@ngx-bookkeeping.api.journal.reversalReasonHint:The text of the reversal, like "Booked on the wrong account"`,
            confirmReversal: $localize`:@@ngx-bookkeeping.api.journal.confirmReversal:Reverse`
        },
        entryForm: {
            documentReferenceHint: $localize`:@@ngx-bookkeeping.api.entryForm.documentReferenceHint:Like the number of the invoice`,
            textHint: $localize`:@@ngx-bookkeeping.api.entryForm.textHint:What was booked, like "Rent March"`,
            lines: $localize`:@@ngx-bookkeeping.api.entryForm.lines:Lines`,
            line: index => $localize`:@@ngx-bookkeeping.api.entryForm.line:Line ${index}:index:`,
            addLine: $localize`:@@ngx-bookkeeping.api.entryForm.addLine:Add a line`,
            removeLine: $localize`:@@ngx-bookkeeping.api.entryForm.removeLine:Remove`,
            removeLineOf: index => $localize`:@@ngx-bookkeeping.api.entryForm.removeLineOf:Remove line ${index}:index:`,
            totalDebit: $localize`:@@ngx-bookkeeping.api.entryForm.totalDebit:Debits`,
            totalCredit: $localize`:@@ngx-bookkeeping.api.entryForm.totalCredit:Credits`,
            difference: $localize`:@@ngx-bookkeeping.api.entryForm.difference:Difference`,
            unbalanced: difference => {
                return $localize`:@@ngx-bookkeeping.api.entryForm.unbalanced:The debits and the credits differ by ${difference}:difference:. An entry is posted once both are equal.`;
            },
            amountMissing: $localize`:@@ngx-bookkeeping.api.entryForm.amountMissing:Enter a debit or a credit.`,
            amountTwice: $localize`:@@ngx-bookkeeping.api.entryForm.amountTwice:Enter either a debit or a credit, not both.`,
            post: $localize`:@@ngx-bookkeeping.api.entryForm.post:Post entry`,
            posted: sequence => $localize`:@@ngx-bookkeeping.api.entryForm.posted:Entry ${sequence}:sequence: was posted.`
        },
        ledger: {
            chooseAccount: $localize`:@@ngx-bookkeeping.api.ledger.chooseAccount:Choose an account to see what was booked on it.`,
            table: account => $localize`:@@ngx-bookkeeping.api.ledger.table:Ledger of ${account}:account:`,
            openingBalance: $localize`:@@ngx-bookkeeping.api.ledger.openingBalance:Opening balance`,
            closingBalance: $localize`:@@ngx-bookkeeping.api.ledger.closingBalance:Closing balance`,
            noLines: $localize`:@@ngx-bookkeeping.api.ledger.noLines:Nothing was booked on the account in the period.`
        },
        trialBalance: {
            until: $localize`:@@ngx-bookkeeping.api.trialBalance.until:Until`,
            untilHint: $localize`:@@ngx-bookkeeping.api.trialBalance.untilHint:The last day whose entries count, the end of the fiscal year when empty`,
            table: (fiscalYear, until) => {
                return $localize`:@@ngx-bookkeeping.api.trialBalance.table:Trial balance of ${fiscalYear}:fiscalYear: until ${until}:until:`;
            },
            number: $localize`:@@ngx-bookkeeping.api.trialBalance.number:No.`,
            debitBalance: $localize`:@@ngx-bookkeeping.api.trialBalance.debitBalance:Debit balance`,
            creditBalance: $localize`:@@ngx-bookkeeping.api.trialBalance.creditBalance:Credit balance`,
            noRows: $localize`:@@ngx-bookkeeping.api.trialBalance.noRows:Nothing was booked in the fiscal year until then.`
        },
        statements: {
            form: $localize`:@@ngx-bookkeeping.api.statements.form:Form`,
            applyingForm: form => $localize`:@@ngx-bookkeeping.api.statements.applyingForm:${form}:form: (the form of the fiscal year)`,
            position: $localize`:@@ngx-bookkeeping.api.statements.position:Position`,
            result: $localize`:@@ngx-bookkeeping.api.statements.result:Result of the fiscal year`,
            final: $localize`:@@ngx-bookkeeping.api.statements.final:Final`,
            finalNote: $localize`:@@ngx-bookkeeping.api.statements.finalNote:The fiscal year is closed. This is the statement archived at its closing.`,
            preliminary: $localize`:@@ngx-bookkeeping.api.statements.preliminary:Preliminary`,
            preliminaryNote: $localize`:@@ngx-bookkeeping.api.statements.preliminaryNote:The fiscal year is open, so its figures can still change.`,
            unmapped: $localize`:@@ngx-bookkeeping.api.statements.unmapped:Accounts without a position`,
            unmappedText: $localize`:@@ngx-bookkeeping.api.statements.unmappedText:These accounts have a balance but no position in this statement, so none of its positions holds them. Map each of them to a position.`
        },
        fiscalYears: {
            fiscalYears: $localize`:@@ngx-bookkeeping.api.fiscalYears.fiscalYears:Fiscal years`,
            start: $localize`:@@ngx-bookkeeping.api.fiscalYears.start:Start`,
            end: $localize`:@@ngx-bookkeeping.api.fiscalYears.end:End`,
            status: $localize`:@@ngx-bookkeeping.api.fiscalYears.status:Status`,
            open: $localize`:@@ngx-bookkeeping.api.fiscalYears.open:Open`,
            closedOn: day => $localize`:@@ngx-bookkeeping.api.fiscalYears.closedOn:Closed on ${day}:day:`,
            fiscalYear: fiscalYear => $localize`:@@ngx-bookkeeping.api.fiscalYears.fiscalYear:Fiscal year ${fiscalYear}:fiscalYear:`,
            add: $localize`:@@ngx-bookkeeping.api.fiscalYears.add:Add a fiscal year`,
            firstStartHint: $localize`:@@ngx-bookkeeping.api.fiscalYears.firstStartHint:The first day of the books`,
            nextStart: day => $localize`:@@ngx-bookkeeping.api.fiscalYears.nextStart:It starts on ${day}:day:, the day after the last fiscal year.`,
            firstEndHint: $localize`:@@ngx-bookkeeping.api.fiscalYears.firstEndHint:The end of its calendar year when empty, or an earlier day for a short first year`,
            nextEndHint: day => $localize`:@@ngx-bookkeeping.api.fiscalYears.nextEndHint:It ends on ${day}:day:, a year after its start, when empty`,
            added: fiscalYear => $localize`:@@ngx-bookkeeping.api.fiscalYears.added:The fiscal year ${fiscalYear}:fiscalYear: was added.`,
            details: $localize`:@@ngx-bookkeeping.api.fiscalYears.details:For the statements`,
            averageEmployees: $localize`:@@ngx-bookkeeping.api.fiscalYears.averageEmployees:Average number of employees`,
            averageEmployeesHint: $localize`:@@ngx-bookkeeping.api.fiscalYears.averageEmployeesHint:During the fiscal year, like 2.5, for the size class of a corporation`,
            balanceSheetNote: $localize`:@@ngx-bookkeeping.api.fiscalYears.balanceSheetNote:Note below the balance sheet`,
            balanceSheetNoteHint: $localize`:@@ngx-bookkeeping.api.fiscalYears.balanceSheetNoteHint:Stated below the balance sheet where the fiscal year states one, like that of a micro corporation`,
            before: $localize`:@@ngx-bookkeeping.api.fiscalYears.before:Before this fiscal year`,
            beforeHint: $localize`:@@ngx-bookkeeping.api.fiscalYears.beforeHint:What the company was on the balance sheet date before the first fiscal year of the books`,
            founded: $localize`:@@ngx-bookkeeping.api.fiscalYears.founded:Founded in this fiscal year`,
            save: $localize`:@@ngx-bookkeeping.api.fiscalYears.save:Save`,
            saved: $localize`:@@ngx-bookkeeping.api.fiscalYears.saved:The fiscal year was saved.`,
            closedNote: day => $localize`:@@ngx-bookkeeping.api.fiscalYears.closedNote:The fiscal year was closed on ${day}:day:. Nothing can be posted into it or changed unless it is reopened.`,
            closing: $localize`:@@ngx-bookkeeping.api.fiscalYears.closing:Closing`,
            proposalsText: $localize`:@@ngx-bookkeeping.api.fiscalYears.proposalsText:The rules of the law the books are held to propose these entries before the fiscal year is closed. Post each of them, then close the year.`,
            noProposals: $localize`:@@ngx-bookkeeping.api.fiscalYears.noProposals:No entry is proposed before closing.`,
            proposalsFailed: $localize`:@@ngx-bookkeeping.api.fiscalYears.proposalsFailed:The entries proposed before closing couldn't be loaded.`,
            proposedBy: conformance => $localize`:@@ngx-bookkeeping.api.fiscalYears.proposedBy:Proposed by ${conformance}:conformance:`,
            proposalLines: text => $localize`:@@ngx-bookkeeping.api.fiscalYears.proposalLines:Lines of "${text}:text:"`,
            postProposal: $localize`:@@ngx-bookkeeping.api.fiscalYears.postProposal:Post`,
            postProposalOf: text => $localize`:@@ngx-bookkeeping.api.fiscalYears.postProposalOf:Post "${text}:text:"`,
            proposalPosted: sequence => $localize`:@@ngx-bookkeeping.api.fiscalYears.proposalPosted:The proposed entry was posted as entry ${sequence}:sequence:.`,
            resultAccount: $localize`:@@ngx-bookkeeping.api.fiscalYears.resultAccount:Result account`,
            resultAccountHint: $localize`:@@ngx-bookkeeping.api.fiscalYears.resultAccountHint:The equity account the result of the year is carried into`,
            close: $localize`:@@ngx-bookkeeping.api.fiscalYears.close:Close fiscal year`,
            closedResult: (fiscalYear, nextFiscalYear) => {
                return $localize`:@@ngx-bookkeeping.api.fiscalYears.closedResult:The fiscal year ${fiscalYear}:fiscalYear: was closed, and the fiscal year ${nextFiscalYear}:nextFiscalYear: opened with its balances.`;
            },
            reopen: $localize`:@@ngx-bookkeeping.api.fiscalYears.reopen:Reopen fiscal year`,
            reopenTitle: fiscalYear => $localize`:@@ngx-bookkeeping.api.fiscalYears.reopenTitle:Reopen the fiscal year ${fiscalYear}:fiscalYear:?`,
            reopenText: $localize`:@@ngx-bookkeeping.api.fiscalYears.reopenText:Reopening reverses its closing: the fiscal year is open again, you can post corrections into it, and then close it again. The opening balances of the next fiscal year are reversed as well, and posted again when you close it.`,
            reopenKeptText: $localize`:@@ngx-bookkeeping.api.fiscalYears.reopenKeptText:Nothing is deleted: the entries of the closing stay in the journal next to their reversals, and the statements archived at the closing stay archived. You may be asked for your second factor.`,
            reopenReason: $localize`:@@ngx-bookkeeping.api.fiscalYears.reopenReason:Reason`,
            reopenReasonHint: $localize`:@@ngx-bookkeeping.api.fiscalYears.reopenReasonHint:Why the fiscal year is reopened, like the error to correct. It is the text of the reversing entries.`,
            reopenFiledNote: $localize`:@@ngx-bookkeeping.api.fiscalYears.reopenFiledNote:The E-Bilanz of this fiscal year is filed with the tax administration. The year may only be reopened to correct it: once it is closed again, prepare a correction of the E-Bilanz and file it again.`,
            forCorrection: $localize`:@@ngx-bookkeeping.api.fiscalYears.forCorrection:This reopening is to correct the filed E-Bilanz`,
            forCorrectionUnknown: $localize`:@@ngx-bookkeeping.api.fiscalYears.forCorrectionUnknown:The accounts of this year are filed already, like an E-Bilanz, and this reopening is to correct them`,
            reopened: fiscalYear => $localize`:@@ngx-bookkeeping.api.fiscalYears.reopened:The fiscal year ${fiscalYear}:fiscalYear: was reopened. Post the corrections, then close it again.`,
            export: $localize`:@@ngx-bookkeeping.api.fiscalYears.export:Export for a tax audit`,
            exportText: $localize`:@@ngx-bookkeeping.api.fiscalYears.exportText:A zip archive of the accounts and the entries of the fiscal year, in the format the software of a tax audit reads.`,
            withDocuments: $localize`:@@ngx-bookkeeping.api.fiscalYears.withDocuments:With the documents`,
            withDocumentsHint: $localize`:@@ngx-bookkeeping.api.fiscalYears.withDocumentsHint:The invoices, receipts, bank statements and archived statements behind the entries`,
            exportOpenHint: $localize`:@@ngx-bookkeeping.api.fiscalYears.exportOpenHint:The fiscal year is open, so entries posted into it later are not in the export. Export it once it is closed.`,
            downloadExport: $localize`:@@ngx-bookkeeping.api.fiscalYears.downloadExport:Download the export`,
            exporting: $localize`:@@ngx-bookkeeping.api.fiscalYears.exporting:Downloading the export`
        },
        expenses: {
            search: $localize`:@@ngx-bookkeeping.api.expenses.search:Search`,
            searchHint: $localize`:@@ngx-bookkeeping.api.expenses.searchHint:A document number or the name of a supplier`,
            add: $localize`:@@ngx-bookkeeping.api.expenses.add:New expense`,
            noExpenses: $localize`:@@ngx-bookkeeping.api.expenses.noExpenses:No expense matches.`,
            pages: $localize`:@@ngx-bookkeeping.api.expenses.pages:Pages of the expenses`,
            supplier: $localize`:@@ngx-bookkeeping.api.expenses.supplier:Supplier`,
            total: $localize`:@@ngx-bookkeeping.api.expenses.total:Total`,
            draft: $localize`:@@ngx-bookkeeping.api.expenses.draft:Draft`,
            recorded: $localize`:@@ngx-bookkeeping.api.expenses.recorded:Recorded`,
            correction: $localize`:@@ngx-bookkeeping.api.expenses.correction:Correction`,
            correctedExpense: $localize`:@@ngx-bookkeeping.api.expenses.correctedExpense:Corrected`,
            correctedBy: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.correctedBy:Corrected by ${documentNumber}:documentNumber:`,
            receipt: $localize`:@@ngx-bookkeeping.api.expenses.receipt:Receipt`,
            receiptOf: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.receiptOf:Download the receipt of ${documentNumber}:documentNumber:`,
            edit: $localize`:@@ngx-bookkeeping.api.expenses.edit:Edit`,
            editOf: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.editOf:Edit ${documentNumber}:documentNumber:`,
            record: $localize`:@@ngx-bookkeeping.api.expenses.record:Record`,
            recordOf: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.recordOf:Record ${documentNumber}:documentNumber:`,
            delete: $localize`:@@ngx-bookkeeping.api.expenses.delete:Delete`,
            deleteOf: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.deleteOf:Delete ${documentNumber}:documentNumber:`,
            correct: $localize`:@@ngx-bookkeeping.api.expenses.correct:Correct`,
            correctOf: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.correctOf:Correct ${documentNumber}:documentNumber:`,
            created: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.created:${documentNumber}:documentNumber: was entered as a draft.`,
            updated: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.updated:${documentNumber}:documentNumber: was saved.`,
            deleted: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.deleted:${documentNumber}:documentNumber: was deleted.`,
            recordedExpense: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.recordedExpense:${documentNumber}:documentNumber: was recorded.`,
            corrected: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.corrected:The correction ${documentNumber}:documentNumber: was recorded.`,
            newTitle: $localize`:@@ngx-bookkeeping.api.expenses.newTitle:New expense`,
            editTitle: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.editTitle:Edit ${documentNumber}:documentNumber:`,
            correctTitle: documentNumber => $localize`:@@ngx-bookkeeping.api.expenses.correctTitle:Correct ${documentNumber}:documentNumber:`,
            correctText: $localize`:@@ngx-bookkeeping.api.expenses.correctText:The correction is recorded in place of the expense, and the entry of the expense is reversed on the day of the new document. An expense is corrected once.`,
            supplierName: $localize`:@@ngx-bookkeeping.api.expenses.supplierName:Supplier`,
            supplierAddress: $localize`:@@ngx-bookkeeping.api.expenses.supplierAddress:Address of the supplier`,
            supplierAddressHint: $localize`:@@ngx-bookkeeping.api.expenses.supplierAddressHint:Its lines as on the document`,
            vatId: $localize`:@@ngx-bookkeeping.api.expenses.vatId:VAT ID of the supplier`,
            documentNumberHint: $localize`:@@ngx-bookkeeping.api.expenses.documentNumberHint:Like the number of the invoice received`,
            dueDate: $localize`:@@ngx-bookkeeping.api.expenses.dueDate:Due date`,
            accountHint: $localize`:@@ngx-bookkeeping.api.expenses.accountHint:The account the amounts before tax are posted on, like the one of the rent`,
            totals: $localize`:@@ngx-bookkeeping.api.expenses.totals:Amounts per VAT rate`,
            totalOf: index => $localize`:@@ngx-bookkeeping.api.expenses.totalOf:VAT rate ${index}:index:`,
            rate: $localize`:@@ngx-bookkeeping.api.expenses.rate:VAT rate in %`,
            net: $localize`:@@ngx-bookkeeping.api.expenses.net:Net`,
            tax: $localize`:@@ngx-bookkeeping.api.expenses.tax:VAT`,
            taxHint: $localize`:@@ngx-bookkeeping.api.expenses.taxHint:Net times the rate, unless the document states another`,
            addTotal: $localize`:@@ngx-bookkeeping.api.expenses.addTotal:Add a VAT rate`,
            removeTotal: $localize`:@@ngx-bookkeeping.api.expenses.removeTotal:Remove`,
            removeTotalOf: index => $localize`:@@ngx-bookkeeping.api.expenses.removeTotalOf:Remove VAT rate ${index}:index:`,
            rateTwice: $localize`:@@ngx-bookkeeping.api.expenses.rateTwice:Each VAT rate is entered once.`,
            receiptFile: $localize`:@@ngx-bookkeeping.api.expenses.receiptFile:Receipt`,
            receiptHint: $localize`:@@ngx-bookkeeping.api.expenses.receiptHint:The document of the expense, like the pdf of the invoice. It is archived unchanged.`,
            save: $localize`:@@ngx-bookkeeping.api.expenses.save:Save draft`,
            saveCorrection: $localize`:@@ngx-bookkeeping.api.expenses.saveCorrection:Record the correction`
        }
    };
}

/**
 * The values of the books when nothing changes them. Their texts are $localize, which an app translates like its own,
 * and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultBookkeepingConfig(): BookkeepingConfig {
    return {
        baseUrl: undefined,
        paths: {
            settings: 'settings',
            accounts: 'accounts',
            fiscalYears: 'fiscal-years',
            entries: 'entries',
            reversal: 'reversal',
            closingProposals: 'closing-proposals',
            closing: 'closing',
            reopening: 'reopening',
            export: 'export',
            statementForms: 'statement-forms',
            journal: 'reports/journal',
            ledger: 'reports/ledger',
            trialBalance: 'reports/trial-balance',
            balanceSheet: 'reports/balance-sheet',
            incomeStatement: 'reports/income-statement',
            expenses: 'expenses',
            recording: 'recording',
            correction: 'correction',
            receipts: 'expense-receipts',
            receiptFile: 'file'
        },
        pageSize: 20,
        // the parts of the date inputs of ui, so a day reads the same in a list as in an input.
        dateFormat: { year: 'numeric', month: '2-digit', day: '2-digit' },
        headingLevel: 2,
        // the classes of § 267 and § 267a HGB, which the size of a corporation is told by.
        sizeClasses: {
            MICRO: $localize`:@@ngx-bookkeeping.api.sizeClasses.micro:Existed before as a micro corporation`,
            SMALL: $localize`:@@ngx-bookkeeping.api.sizeClasses.small:Existed before as a small corporation`,
            MEDIUM: $localize`:@@ngx-bookkeeping.api.sizeClasses.medium:Existed before as a medium-sized corporation`,
            LARGE: $localize`:@@ngx-bookkeeping.api.sizeClasses.large:Existed before as a large corporation`
        },
        conformances: {},
        canReopen: false,
        canManageExpenses: false,
        labels: getDefaultBookkeepingLabels(),
        postProposalConfirmDialogData: {
            title: $localize`:@@ngx-bookkeeping.api.postProposalConfirmDialogData.title:Post this entry?`,
            paragraphs: [$localize`:@@ngx-bookkeeping.api.postProposalConfirmDialogData.paragraphs:It is posted into the books as it is proposed. A posted entry is only corrected by reversing it.`],
            confirmButtonLabel: $localize`:@@ngx-bookkeeping.api.postProposalConfirmDialogData.confirmButtonLabel:Post`,
            cancelButtonLabel: $localize`:@@ngx-bookkeeping.api.postProposalConfirmDialogData.cancelButtonLabel:Cancel`,
            confirmButtonColor: 'primary'
        },
        closeConfirmDialogData: {
            title: $localize`:@@ngx-bookkeeping.api.closeConfirmDialogData.title:Close this fiscal year?`,
            paragraphs: [
                $localize`:@@ngx-bookkeeping.api.closeConfirmDialogData.paragraphs.postings:Nothing can be posted into it afterwards. Its balance sheet and income statement are archived as they are, and the next fiscal year opens with its balances.`,
                $localize`:@@ngx-bookkeeping.api.closeConfirmDialogData.paragraphs.final:This can't be undone.`
            ],
            confirmButtonLabel: $localize`:@@ngx-bookkeeping.api.closeConfirmDialogData.confirmButtonLabel:Close fiscal year`,
            cancelButtonLabel: $localize`:@@ngx-bookkeeping.api.closeConfirmDialogData.cancelButtonLabel:Cancel`,
            confirmButtonColor: 'error'
        },
        recordExpenseConfirmDialogData: {
            title: $localize`:@@ngx-bookkeeping.api.recordExpenseConfirmDialogData.title:Record this expense?`,
            paragraphs: [$localize`:@@ngx-bookkeeping.api.recordExpenseConfirmDialogData.paragraphs:It is posted on its document date. A recorded expense isn't changed or deleted, only corrected.`],
            confirmButtonLabel: $localize`:@@ngx-bookkeeping.api.recordExpenseConfirmDialogData.confirmButtonLabel:Record`,
            cancelButtonLabel: $localize`:@@ngx-bookkeeping.api.recordExpenseConfirmDialogData.cancelButtonLabel:Cancel`,
            confirmButtonColor: 'primary'
        },
        deleteExpenseConfirmDialogData: {
            title: $localize`:@@ngx-bookkeeping.api.deleteExpenseConfirmDialogData.title:Delete this draft?`,
            paragraphs: [$localize`:@@ngx-bookkeeping.api.deleteExpenseConfirmDialogData.paragraphs:The draft is deleted with what it states. Its receipt stays archived. This can't be undone.`],
            confirmButtonLabel: $localize`:@@ngx-bookkeeping.api.deleteExpenseConfirmDialogData.confirmButtonLabel:Delete`,
            cancelButtonLabel: $localize`:@@ngx-bookkeeping.api.deleteExpenseConfirmDialogData.cancelButtonLabel:Cancel`,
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
function mergeLabels(parent: BookkeepingLabels, changes: BookkeepingLabelsChanges | undefined): BookkeepingLabels {
    return {
        common: { ...parent.common, ...changes?.common },
        journal: { ...parent.journal, ...changes?.journal },
        entryForm: { ...parent.entryForm, ...changes?.entryForm },
        ledger: { ...parent.ledger, ...changes?.ledger },
        trialBalance: { ...parent.trialBalance, ...changes?.trialBalance },
        statements: { ...parent.statements, ...changes?.statements },
        fiscalYears: { ...parent.fiscalYears, ...changes?.fiscalYears },
        expenses: { ...parent.expenses, ...changes?.expenses }
    };
}

/**
 * Where the books are, and the values their views use, below this injector. Change them with provideBookkeepingConfig.
 */
export const BOOKKEEPING_CONFIG: InjectionToken<BookkeepingConfig> = new InjectionToken<BookkeepingConfig>(
    'BOOKKEEPING_CONFIG',
    { providedIn: 'root', factory: () => getDefaultBookkeepingConfig() }
);

/**
 * Sets where the books are, `{ baseUrl }`, and changes the values their views use, like the labels to translate them.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it. Values
 * you leave out are taken from the parent injector, including single paths, labels and texts of the dialogs.
 * @param config - The values to change.
 * @returns The provider for BOOKKEEPING_CONFIG.
 */
export function provideBookkeepingConfig(config: BookkeepingConfigChanges): Provider {
    return {
        provide: BOOKKEEPING_CONFIG,
        useFactory: (): BookkeepingConfig => {
            const parent: BookkeepingConfig = inject(BOOKKEEPING_CONFIG, { skipSelf: true, optional: true })
                ?? getDefaultBookkeepingConfig();
            return {
                ...parent,
                ...config,
                baseUrl: config.baseUrl ?? parent.baseUrl,
                paths: { ...parent.paths, ...config.paths },
                labels: mergeLabels(parent.labels, config.labels),
                postProposalConfirmDialogData: { ...parent.postProposalConfirmDialogData, ...config.postProposalConfirmDialogData },
                closeConfirmDialogData: { ...parent.closeConfirmDialogData, ...config.closeConfirmDialogData },
                recordExpenseConfirmDialogData: { ...parent.recordExpenseConfirmDialogData, ...config.recordExpenseConfirmDialogData },
                deleteExpenseConfirmDialogData: { ...parent.deleteExpenseConfirmDialogData, ...config.deleteExpenseConfirmDialogData }
            };
        }
    };
}