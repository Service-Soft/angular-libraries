import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { inject, Injector, runInInjectionContext } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingPerformanceUtilities, BookkeepingExpensesLabels, BookkeepingService, BookkeepingSupplierOption } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ExpenseReceiptProposalModel, ExpenseSupplierModel } from 'zibri-contract';

import { ExpenseItemUtilities } from './expense-item.utilities';
import { type ExpenseSupplier } from './expense-supplier.entity';
import { ExpenseSupplierUtilities } from './expense-supplier.utilities';
import { type Expense } from './expense.entity';

/**
 * The values of an Expense that only the e-invoice of its receipt states, which the form shows and doesn't save.
 */
type ReceiptProposalValues = Pick<Partial<Expense>, 'receiptNotice' | 'invoiceSeller' | 'supplierConfirmed'>;

/**
 * Fills in an Expense from the e-invoice the user chose as its receipt, through the route of zibri the app turns on.
 */
export abstract class ExpenseReceiptProposalUtilities {
    /**
     * Resolves what a receipt the user chose changes of an expense. A pdf or an xml file is read by the server, and an
     * e-invoice fills in the document, its days, its currency and its amounts, and the supplier while the expense has
     * none. The receipt then states what was read, or why it wasn't, like for a credit note. A file that
     * carries no e-invoice, or a server that doesn't read them, changes nothing. It runs in an injection context.
     * @param expense - The values of the form, with the receipt chosen.
     * @param bookkeepingService - The service of the books.
     * @param labels - The texts of the expenses.
     * @returns The values that change, or a promise of them for a file the server reads.
     */
    static resolveChange(
        expense: Partial<Expense>,
        bookkeepingService: BookkeepingService,
        labels: BookkeepingExpensesLabels
    ): Partial<Expense> | Promise<Partial<Expense>> {
        const receipt: unknown = expense.receipt;
        const { resolveSuppliers }: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);
        const injector: Injector = inject(Injector);
        const suppliers: () => Promise<BookkeepingSupplierOption[] | undefined> = async () => resolveSuppliers == undefined
            ? undefined
            : await runInInjectionContext(injector, resolveSuppliers);
        return receipt instanceof File && this.isEInvoiceCandidate(receipt)
            ? this.resolveProposal(receipt, expense, bookkeepingService, labels, suppliers)
            : this.getCleared();
    }

    /**
     * Whether the e-invoice of the receipt names another seller than the supplier of the expense: by their VAT ids when
     * both have one, else by their names.
     * @param expense - The values of the form.
     * @returns True while they differ.
     */
    static isSellerMismatch(expense: Partial<Expense>): boolean {
        const seller: ExpenseSupplierModel | undefined = expense.invoiceSeller;
        const supplier: Partial<ExpenseSupplier> | undefined = expense.supplier;
        // a supplier that is still missing is none to compare with
        if (seller == undefined || (supplier?.name ?? '').trim() === '') {
            return false;
        }
        return !ExpenseSupplierUtilities.isSame(seller, supplier);
    }

    private static async resolveProposal(
        file: File,
        expense: Partial<Expense>,
        bookkeepingService: BookkeepingService,
        labels: BookkeepingExpensesLabels,
        suppliers: () => Promise<BookkeepingSupplierOption[] | undefined>
    ): Promise<Partial<Expense>> {
        let proposal: ExpenseReceiptProposalModel;
        try {
            proposal = await bookkeepingService.resolveReceiptProposal(file);
        }
        catch (error) {
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            // a route the app didn't turn on, or a file without an e-invoice, like a scan, which the user enters by hand
            if (error.status === HttpStatusCode.NotFound || error.status === HttpStatusCode.UnsupportedMediaType) {
                return this.getCleared();
            }
            const message: string | undefined = ErrorResponseUtilities.findErrorResponseBody(error)?.message;
            if (error.status !== HttpStatusCode.BadRequest || message == undefined) {
                throw error;
            }
            return { ...this.getCleared(), receiptNotice: message };
        }
        const findings: string[] = proposal.invoice.findings.map(finding => finding.message);
        return {
            receiptNotice: findings.length === 0 ? labels.receiptRead : labels.receiptFindings(findings.join(' ')),
            invoiceSeller: proposal.supplier,
            supplierConfirmed: undefined,
            ...await this.resolveSupplier(proposal.supplier, expense, suppliers),
            documentNumber: proposal.documentNumber,
            documentDate: BookkeepingDayUtilities.resolveLocalDate(proposal.documentDate),
            dueDate: proposal.dueDate == undefined ? undefined : BookkeepingDayUtilities.resolveLocalDate(proposal.dueDate),
            // an invoice that doesn't say it leaves what the user gave
            ...proposal.performanceStart == undefined
                ? {}
                : { performanceEnd: undefined, ...BookkeepingPerformanceUtilities.resolveLocalPeriod(proposal) },
            currency: proposal.currency,
            // one entered for another currency is none for this one
            ...expense.currency === proposal.currency ? {} : { exchangeRate: undefined },
            ...ExpenseItemUtilities.resolveValues(proposal)
        };
    }

    // the server reads a pdf and the xml of an e-invoice, whose type each system names differently, so by its name as well
    private static isEInvoiceCandidate(file: File): boolean {
        return file.type === 'application/pdf' || file.type.endsWith('/xml') || /\.(pdf|xml)$/i.test(file.name);
    }

    private static getCleared(): ReceiptProposalValues {
        return { receiptNotice: undefined, invoiceSeller: undefined, supplierConfirmed: undefined };
    }

    // the seller for an expense without a supplier: chosen where it is one of the app, and typed in for an app without any
    private static async resolveSupplier(
        seller: ExpenseSupplierModel,
        expense: Partial<Expense>,
        suppliers: () => Promise<BookkeepingSupplierOption[] | undefined>
    ): Promise<Partial<Expense>> {
        if ((expense.supplier?.name ?? '').trim() !== '') {
            return {};
        }
        const options: BookkeepingSupplierOption[] | undefined = await suppliers();
        if (options == undefined) {
            return { supplier: ExpenseSupplierUtilities.toSupplier(seller) };
        }
        const chosenSupplier: BookkeepingSupplierOption | undefined = ExpenseSupplierUtilities.findSame(seller, options);
        return chosenSupplier == undefined
            ? {}
            : { chosenSupplier, ...ExpenseSupplierUtilities.resolveChange({ chosenSupplier, invoiceSeller: seller }) };
    }
}