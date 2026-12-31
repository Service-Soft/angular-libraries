import { inject, LOCALE_ID } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingAmountUtilities, BookkeepingCommonLabels, BookkeepingContinuity, BookkeepingContinuityUtilities, BookkeepingCurrencyUtilities, BookkeepingExpensesLabels, BookkeepingPerformanceUtilities, BookkeepingService, BookkeepingSupplierOption } from '@service-soft/ngx-bookkeeping/api';
import { VatReason, VatReasonUtilities } from '@service-soft/ngx-bookkeeping/vat-reason';
import { ArraySummaryItem, EntityFile, Property, ValidateCustom } from '@service-soft/ngx-entity/entity';
import { BookkeepingVatMethodModel, ExpenseExchangeModel, ExpenseSupplierModel } from 'zibri-contract';

import { ExpenseExchangeUtilities } from './expense-exchange.utilities';
import { ExpenseItem } from './expense-item.model';
import { ExpenseItemUtilities } from './expense-item.utilities';
import { ExpenseReceiptProposalUtilities } from './expense-receipt-proposal.utilities';
import { ExpenseSupplier } from './expense-supplier.entity';
import { ExpenseSupplierUtilities } from './expense-supplier.utilities';
import { ExpenseTaxTotal } from './expense-tax-total.model';
import { ExpenseTaxTotalUtilities } from './expense-tax-total.utilities';
import { ExpenseVatReasonUtilities } from './expense-vat-reason.utilities';
import { ExpenseVatUtilities } from './expense-vat.utilities';

/**
 * The types of files a receipt is, which the browser offers to choose from: a pdf, an image, or the xml of an e-invoice.
 */
const RECEIPT_TYPES: string[] = ['application/pdf', 'image/*', 'application/xml', 'text/xml', '.xml'];

/**
 * An expense of the books of provideBookkeepingConfig, as the ExpenseService reads and writes it: a draft, which
 * changes until it is recorded, or a recorded one, which is only corrected. Its days are the local days the date inputs
 * show, and its receipt is the file the form shows, which the service uploads before it saves the expense. Its texts
 * are the ones of provideBookkeepingConfig.
 */
@ValidateCustom<Expense>(expense => {
    // a form runs it in its injection context, once every field is valid.
    const fractionDigits: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(expense.currency);
    const off: ExpenseTaxTotal | undefined = expense.taxDiffers === true
        ? expense.totals.find(total => ExpenseTaxTotalUtilities.isTaxOff(total, fractionDigits))
        : undefined;
    if (off != undefined) {
        const calculated: number = ExpenseTaxTotalUtilities.resolveTax({ ...off, tax: undefined }, fractionDigits);
        const message: string = getLabels().taxOff(formatRate(off.rate), formatAmount(calculated, expense.currency));
        return [{ property: 'totals', code: 'taxOff', message }];
    }
    return BookkeepingPerformanceUtilities.isEndInvalid(expense)
        ? [{ property: 'performanceEnd', code: 'performanceEndInvalid', message: getCommonLabels().performanceEndInvalid }]
        : [];
})
export class Expense {
    /**
     * The id of the expense.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * The supplier of the app the user chose, one of `resolveSuppliers` of the config, or the one that is known already.
     * It only shows for an app with suppliers, and isn't saved: the expense keeps its supplierId and a copy as supplier.
     */
    @Property.custom<Expense, BookkeepingSupplierOption>({
        displayName: () => getLabels().supplier,
        component: async () => (await import('./expense-supplier-field.component')).ExpenseSupplierFieldComponent,
        display: expense => ExpenseSupplierUtilities.isOfApp(expense),
        required: false,
        change: expense => ExpenseSupplierUtilities.resolveChange(expense),
        defaultWidths: [12, 12, 12]
    })
    chosenSupplier?: BookkeepingSupplierOption;

    /**
     * That the document names the supplier of the app differently, like an old address, which the form asks for then.
     */
    @Property.boolean({
        displayName: () => getLabels().supplierDiffers,
        display: expense => ExpenseSupplierUtilities.isDifferenceAsked(expense),
        required: false,
        change: expense => ExpenseSupplierUtilities.resolveDifferenceChange(expense),
        defaultWidths: [12, 12, 12]
    })
    supplierDiffers?: boolean;

    /**
     * Who issued the document, as it states it.
     */
    @Property.object({
        displayName: () => getLabels().supplier,
        cls: () => ExpenseSupplier,
        display: expense => ExpenseSupplierUtilities.isTyped(expense),
        change: (expense, previous) => ExpenseSupplierUtilities.resolveCountryChange(expense, previous)
    })
    supplier!: ExpenseSupplier;

    /**
     * That the expense is saved for its supplier although its e-invoice names another seller, which the form asks for
     * then, and doesn't save.
     */
    @Property.boolean({
        displayName: () => getLabels().supplierConfirmed,
        description: expense => getLabels().supplierMismatch(expense.invoiceSeller?.name ?? ''),
        display: expense => ExpenseReceiptProposalUtilities.isSellerMismatch(expense),
        mustBeChecked: expense => ExpenseReceiptProposalUtilities.isSellerMismatch(expense),
        required: false,
        defaultWidths: [12, 12, 12]
    })
    supplierConfirmed?: boolean;

    /**
     * The number of the document, like the one of the invoice received.
     */
    @Property.string({ displayName: () => getCommonLabels().documentReference, description: () => getLabels().documentNumberHint })
    documentNumber!: string;

    /**
     * The day of the document, which the expense is posted on. Today for a new one.
     */
    @Property.date({ displayName: () => getCommonLabels().documentDate, default: () => new Date() })
    documentDate!: Date;

    /**
     * The day the document was received, which only shows where the month its VAT is deducted in depends on it.
     */
    @Property.date({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.vat.receivedOn,
        description: () => inject(BOOKKEEPING_CONFIG).labels.vat.receivedOnHint,
        display: expense => ExpenseVatUtilities.isReceivedOnShown(expense),
        required: expense => ExpenseVatUtilities.isReceivedOnRequired(expense),
        before: () => new Date()
    })
    receivedOn?: Date;

    /**
     * The day the expense is due, if any.
     */
    @Property.date({ displayName: () => getLabels().dueDate, required: false })
    dueDate?: Date;

    /**
     * The first day of what the expense is for, which decides the fiscal year it counts in.
     */
    @Property.date({ displayName: () => getCommonLabels().performanceStart, description: () => getCommonLabels().performanceStartHint })
    performanceStart!: Date;

    /**
     * The last day of what the expense is for, empty for something done on one day.
     */
    @Property.date({
        displayName: () => getCommonLabels().performanceEnd,
        description: () => getCommonLabels().performanceEndHint,
        required: false
    })
    performanceEnd?: Date;

    /**
     * The id of the account the amounts before tax are posted on, but for the items with one of their own.
     */
    @Property.string({
        displayName: () => getCommonLabels().account,
        description: () => getLabels().accountHint,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        // the open accounts, and the one of the expense, also when it was closed since
        loadOptions: async expense => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            expense.accountId
        )
    })
    accountId!: string;

    /**
     * The currency of the amounts, as an ISO 4217 code like 'EUR'. The one of the books for a new expense. The api converts another
     * one when the expense is recorded.
     */
    @Property.string({
        displayName: () => getLabels().currency,
        description: () => getLabels().currencyHint,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        options: expense => BookkeepingCurrencyUtilities.resolveOptions(inject(LOCALE_ID), expense.currency),
        change: expense => ExpenseExchangeUtilities.resolveCurrencyChange(expense)
    })
    currency!: string;

    /**
     * What the document bills, one item at least, as rows, with the net, the VAT of each rate and the total below them.
     */
    @Property.array({
        displayName: () => getLabels().items,
        description: () => getLabels().itemsHint,
        minItems: 1,
        // the same thing bought twice may be on two lines
        allowDuplicates: true,
        items: { type: 'object', cls: () => ExpenseItem, displayStyle: 'rows', divided: true, addLabel: () => getLabels().addItem },
        summary: expense => resolveSummary(expense),
        change: expense => ExpenseItemUtilities.resolveChange(expense),
        defaultWidths: [12, 12, 12]
    })
    items!: ExpenseItem[];

    /**
     * How much of the currency one unit of the currency of the books is, which the form only asks for where no rate is published, and
     * otherwise shows. It only shows for another currency than the one of the books.
     */
    @Property.custom<Expense, number>({
        displayName: () => getLabels().exchangeRate,
        component: async () => (await import('./expense-exchange-field.component')).ExpenseExchangeFieldComponent,
        display: expense => ExpenseExchangeUtilities.isConverted(expense),
        required: false,
        defaultWidths: [12, 12, 12]
    })
    exchangeRate?: number;

    /**
     * That the items are posted on different accounts, which the form asks for then.
     */
    @Property.boolean({
        displayName: () => getLabels().accountsDiffer,
        display: expense => expense.accountsDiffer === true || (expense.recordedAt == undefined && (expense.items?.length ?? 0) > 1),
        required: false,
        change: expense => ExpenseItemUtilities.resolveAccountsChange(expense),
        defaultWidths: [12, 12, 12]
    })
    accountsDiffer?: boolean;

    /**
     * What the reasons of the items depend on, like the country of the supplier, and those they start with. It shows where the
     * books ask for a reason, like for items without VAT, and isn't saved: each item keeps its own.
     */
    @Property.custom<Expense, VatReason>({
        displayName: () => getLabels().vatReason,
        component: async () => (await import('./expense-vat-reason-field.component')).ExpenseVatReasonFieldComponent,
        display: expense => ExpenseVatReasonUtilities.resolveRates(expense).length > 0,
        required: false,
        isEqual: (a, b) => VatReasonUtilities.isSame(a, b),
        change: expense => ExpenseVatReasonUtilities.resolveChange(expense),
        defaultWidths: [12, 12, 12]
    })
    vatReason?: VatReason;

    /**
     * Whether what the expense is for was supplied all the time or finished at the end, which only shows for a long period, where
     * the days its VAT is owed on depend on it.
     */
    @Property.string({
        displayName: () => getCommonLabels().continuity,
        description: () => getCommonLabels().continuityHint,
        displayStyle: 'dropdown',
        display: expense => ExpenseVatUtilities.isContinuityAsked(expense),
        options: () => BookkeepingContinuityUtilities.resolveOptions(),
        defaultWidths: [6, 6, 12]
    })
    continuity?: BookkeepingContinuity;

    /**
     * That the document states another VAT than the one worked out, which the form asks for then.
     */
    @Property.boolean({
        displayName: () => getLabels().taxDiffers,
        display: expense => expense.taxDiffers === true
            || (expense.recordedAt == undefined && expense.totals?.some(({ rate }) => rate > 0) === true),
        required: false,
        change: expense => ExpenseItemUtilities.resolveChange(expense),
        defaultWidths: [12, 12, 12]
    })
    taxDiffers?: boolean;

    /**
     * What the items add up to for each VAT rate, worked out of them. The form shows it for the VAT the document states.
     */
    @Property.array({
        displayName: () => getLabels().totals,
        display: expense => expense.taxDiffers === true,
        // the rates are those of the items, so none is added or removed here
        minItems: expense => expense.totals?.length,
        maxItems: expense => expense.totals?.length,
        items: { type: 'object', cls: () => ExpenseTaxTotal, displayStyle: 'rows' },
        change: expense => ExpenseItemUtilities.resolveChange(expense),
        defaultWidths: [12, 12, 12]
    })
    totals!: ExpenseTaxTotal[];

    /**
     * The receipt: the one of the expense, or the file the user chose instead. Null for none. An e-invoice the user
     * chooses, as its xml or a pdf that carries it, fills in the expense, as ExpenseReceiptProposalUtilities resolves it.
     */
    @Property.file({
        displayName: () => getLabels().receiptFile,
        description: expense => expense.receiptNotice ?? getLabels().receiptHint,
        allowedFileTypes: RECEIPT_TYPES,
        required: false,
        defaultWidths: [12, 12, 12],
        change: expense => ExpenseReceiptProposalUtilities.resolveChange(expense, inject(BookkeepingService), getLabels())
    })
    receipt?: EntityFile | null;

    /**
     * When the expense was recorded, undefined for a draft.
     */
    @Property.date({ displayName: () => getLabels().status, omitForCreate: true, readonly: true, display: false, required: false })
    recordedAt?: Date;

    // what the api answers beside, which the form doesn't show.
    /**
     * The currency of the books, which an expense in another one is converted to.
     */
    booksCurrency?: string;

    /**
     * What a recorded expense in another currency than the books was posted at.
     */
    exchange?: ExpenseExchangeModel;

    /**
     * The VAT methods of the books, none for books that work out no VAT, which decide whether the form asks for
     * receivedOn.
     */
    vatMethods?: BookkeepingVatMethodModel[];

    /**
     * The id of the supplier of the app the expense names, like a row of its own supplier table.
     */
    supplierId?: string;

    /**
     * Whether that supplier is known already, like on its page, so that the form names it instead of asking for it.
     */
    isSupplierFixed?: boolean;

    /**
     * The id of the receipt the expense names.
     */
    receiptId?: string;

    /**
     * The id of the expense this one corrects.
     */
    correctsExpenseId?: string;

    /**
     * The id of the expense that corrects this one.
     */
    correctedByExpenseId?: string;

    /**
     * The document number of the expense that corrects this one, when it was on the same page.
     */
    correctedByDocumentNumber?: string;

    // what the form holds of the e-invoice of a receipt the user chose, which isn't saved.
    /**
     * What the e-invoice of the receipt the user chose states, or why it wasn't read, which the receipt shows.
     */
    receiptNotice?: string;

    /**
     * The seller the e-invoice of the receipt the user chose names, which the supplier is checked against.
     */
    invoiceSeller?: ExpenseSupplierModel;
}

/**
 * Resolves the net, the VAT of each rate and the total of an expense, in its currency, as the summary of its items, like at
 * the bottom of an invoice, and below it what of it is VAT itself, and the VAT the company owes itself. The form resolves it in its injection context.
 * @param expense - The values of the form.
 * @returns The amounts, or nothing while the currency isn't known.
 */
function resolveSummary(expense: Partial<Expense>): ArraySummaryItem[] {
    const { currency, totals = [] } = expense;
    if (currency == undefined) {
        return [];
    }
    const fractionDigits: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(currency);
    const toAmount: (minorUnits: number) => number = minorUnits => minorUnits / (10 ** fractionDigits);
    const net: number = ExpenseTaxTotalUtilities.resolveTotal(totals.map(total => ({ net: total.net, tax: 0 })), fractionDigits);
    return [
        { label: getLabels().net, value: formatAmount(toAmount(net), currency) },
        ...totals.filter(({ rate }) => rate > 0).map(total => ({
            label: getLabels().taxOf(formatRate(total.rate)),
            value: formatAmount(ExpenseTaxTotalUtilities.resolveTax(total, fractionDigits), currency)
        })),
        { label: getLabels().gross, value: formatAmount(toAmount(ExpenseTaxTotalUtilities.resolveTotal(totals, fractionDigits)), currency) },
        ...ExpenseVatReasonUtilities.resolveDeductedTaxes(expense, fractionDigits).map(({ name, tax }) => ({
            label: getLabels().deductedTaxOf(name),
            value: formatAmount(toAmount(tax), currency)
        })),
        ...ExpenseVatReasonUtilities.resolveOwedTaxes(expense, fractionDigits).map(({ rate, tax }) => ({
            label: getLabels().owedTaxOf(formatRate(rate)),
            value: formatAmount(toAmount(tax), currency)
        }))
    ];
}

/**
 * Formats an amount in the language of the app, with its currency once that is known.
 * @param amount - The amount.
 * @param currency - The currency.
 * @returns The amount, like '€19.00'.
 */
function formatAmount(amount: number, currency: string | undefined): string {
    const locale: string = inject(LOCALE_ID);
    return (currency == undefined ? new Intl.NumberFormat(locale) : BookkeepingAmountUtilities.resolveFormat(currency, locale)).format(amount);
}

/**
 * Formats a VAT rate in the language of the app.
 * @param rate - The rate in percent.
 * @returns The rate, like '5.5'.
 */
function formatRate(rate: number): string {
    return new Intl.NumberFormat(inject(LOCALE_ID)).format(rate);
}

/**
 * Gets the texts of the expenses of the app, as a text of the form runs in its injection context.
 * @returns The texts of the expenses.
 */
function getLabels(): BookkeepingExpensesLabels {
    return inject(BOOKKEEPING_CONFIG).labels.expenses;
}

/**
 * Gets the common texts of the books of the app, as a text of the form runs in its injection context.
 * @returns The common texts.
 */
function getCommonLabels(): BookkeepingCommonLabels {
    return inject(BOOKKEEPING_CONFIG).labels.common;
}