import { inject, LOCALE_ID } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, BookkeepingEntryFormLabels, BookkeepingPerformanceUtilities, BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { ArraySummaryItem, Property, ValidateCustom } from '@service-soft/ngx-entity/entity';
import { VatNumberRule } from 'zibri-contract';

import { JournalEntryCurrency } from './journal-entry-currency.model';
import { JournalEntryLine } from './journal-entry-line.model';
import { JournalEntrySums } from './journal-entry-sums.model';
import { JournalEntryVatAccount } from './journal-entry-vat-account.model';
import { JournalEntryVatBooks } from './journal-entry-vat-books.model';
import { JournalEntryVatPurchaseUtilities } from './journal-entry-vat-purchase.utilities';
import { JournalEntryVatReason } from './journal-entry-vat-reason.type';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntryVatSaleUtilities } from './journal-entry-vat-sale.utilities';
import { JournalEntryVatSource } from './journal-entry-vat-source.type';
import { JournalEntryVatUtilities } from './journal-entry-vat.utilities';
import { JournalEntryUtilities } from './journal-entry.utilities';

/**
 * An entry of the books of provideBookkeepingConfig, as the JournalEntryService posts it: the days of the document and
 * of the posting, today at first, the number of the document, what was booked, and two or more lines, each on an open
 * account with a debit or a credit. The sums of both sides and their difference show below the lines, and the form only
 * submits once they are equal. The amounts are in the currency the form is opened with, the one of the books, and its
 * texts are the ones of provideBookkeepingConfig. Opened with the vatBooks of books with a VAT method, it says what the
 * lines mean for the VAT, and asks only for what they leave open.
 */
@ValidateCustom<JournalEntry>(entry => {
    // a form runs it in its injection context, once every line has an account and an amount on one side.
    if (BookkeepingPerformanceUtilities.isEndInvalid(entry)) {
        return [{ property: 'performanceEnd', code: 'performanceEndInvalid', message: getCommonLabels().performanceEndInvalid }];
    }
    const currency: JournalEntryCurrency | undefined = JournalEntryUtilities.resolveCurrency(entry.currency, inject(LOCALE_ID));
    if (currency == undefined) {
        return [];
    }
    const { debit, credit }: JournalEntrySums = JournalEntryUtilities.resolveSums(entry.lines, currency.fractionDigits);
    return debit === credit
        ? []
        : [
            {
                code: 'unbalanced',
                message: getLabels().unbalanced(JournalEntryUtilities.formatMinorUnits(Math.abs(debit - credit), currency))
            }
        ];
})
export class JournalEntry {
    /**
     * The id of the entry.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * The number of the entry in its fiscal year.
     */
    @Property.number({ displayName: 'Number', omitForCreate: true, readonly: true, display: false })
    sequence!: number;

    /**
     * The currency of the amounts, the one of the books, which the form is opened with.
     */
    @Property.string({ displayName: 'Currency', display: false, required: false })
    currency!: string;

    /**
     * The day of the document, today for a new one.
     */
    @Property.date({ displayName: () => getCommonLabels().documentDate, default: () => new Date() })
    documentDate!: Date;

    /**
     * The day the entry is booked on, today for a new one.
     */
    @Property.date({ displayName: () => getCommonLabels().postingDate, default: () => new Date() })
    postingDate!: Date;

    /**
     * The first day of what the entry books, if it is another one than the posting date. An entry with VAT the company owes
     * itself needs it.
     */
    @Property.date({
        displayName: () => getCommonLabels().performanceStart,
        description: entry => JournalEntryVatUtilities.isPerformanceAsked(entry) ? getVatLabels().performanceNeeded : getCommonLabels().performanceStartHint,
        required: entry => JournalEntryVatUtilities.isPerformanceAsked(entry)
    })
    performanceStart?: Date;

    /**
     * The last day of what the entry books, empty for something done on one day.
     */
    @Property.date({
        displayName: () => getCommonLabels().performanceEnd,
        description: () => getCommonLabels().performanceEndHint,
        required: false
    })
    performanceEnd?: Date;

    /**
     * The number of the document, like the one of an invoice.
     */
    @Property.string({
        displayName: () => getCommonLabels().documentReference,
        description: () => getLabels().documentReferenceHint,
        required: false
    })
    documentReference?: string;

    /**
     * What was booked, like 'Rent March'.
     */
    @Property.string({ displayName: () => getCommonLabels().text, description: () => getLabels().textHint })
    text!: string;

    /**
     * The lines, two at least, as rows, with the sums of both sides and their difference below them.
     */
    @Property.array({
        displayName: () => getLabels().lines,
        minItems: 2,
        items: { type: 'object', cls: () => JournalEntryLine, displayStyle: 'rows', addLabel: () => getLabels().addLine },
        summary: entry => resolveSummary(entry),
        defaultWidths: [12, 12, 12]
    })
    lines!: JournalEntryLine[];

    /**
     * Where the VAT of the entry comes from: its lines, which its field puts into words, unless the user describes it.
     */
    @Property.custom<JournalEntry, JournalEntryVatSource>({
        displayName: () => getVatLabels().vatOfEntry,
        component: async () => (await import('./journal-entry-vat-field.component')).JournalEntryVatFieldComponent,
        display: entry => JournalEntryVatUtilities.isAsked(entry),
        required: false,
        change: entry => JournalEntryVatUtilities.resolveSourceChange(entry),
        defaultWidths: [12, 12, 12]
    })
    vatSource?: JournalEntryVatSource;

    /**
     * What was bought, by its name, which only shows where an account holds the VAT of several that the company owes itself.
     */
    @Property.string({
        displayName: () => getVatLabels().purchaseKind,
        display: entry => JournalEntryVatUtilities.resolvePurchaseKinds(entry).length > 0,
        displayStyle: 'dropdown',
        options: entry => JournalEntryVatPurchaseUtilities.resolveOptions(JournalEntryVatUtilities.resolvePurchaseKinds(entry)),
        defaultWidths: [12, 12, 12]
    })
    vatPurchaseKind?: string;

    /**
     * The VAT ID of the customer, which only shows where the entry sells something without VAT that depends on it.
     */
    @Property.string({
        displayName: () => getVatLabels().customerVatNumber,
        description: entry => JournalEntryVatUtilities.findVatNumberRule(entry) === VatNumberRule.CONDITION
            ? getVatLabels().customerVatNumberNeeded
            : getVatLabels().customerVatNumberOpen,
        display: entry => JournalEntryVatUtilities.findVatNumberRule(entry) != undefined,
        required: entry => JournalEntryVatUtilities.findVatNumberRule(entry) === VatNumberRule.CONDITION,
        defaultWidths: [12, 12, 12]
    })
    vatCustomerNumber?: string;

    /**
     * The day such VAT counts on, which only shows for a posted entry that doesn't say when the work was done.
     */
    @Property.date({
        displayName: () => getVatLabels().owedOn,
        description: entry => JournalEntryVatUtilities.findPurchaseKind(entry)?.dayDescription ?? '',
        display: entry => JournalEntryVatUtilities.isOwedOnAsked(entry)
    })
    vatOwedOn?: Date;

    /**
     * The day the document was received, which only shows where the month its VAT is deducted in depends on it.
     */
    @Property.date({
        displayName: () => getVatLabels().receivedOn,
        description: () => getVatLabels().receivedOnHint,
        display: entry => JournalEntryVatUtilities.isReceivedOnAsked(entry),
        before: () => new Date()
    })
    vatReceivedOn?: Date;

    /**
     * Why the entry takes VAT back, which only shows where no account says it.
     */
    @Property.string({
        displayName: () => getVatLabels().reason,
        display: entry => JournalEntryVatUtilities.isReasonAsked(entry),
        displayStyle: 'dropdown',
        options: () => [
            { label: getVatLabels().reasons.changed, value: 'CHANGED' },
            { label: getVatLabels().reasons.unpaid, value: 'UNPAID' }
        ]
    })
    vatReason?: JournalEntryVatReason;

    /**
     * What the entry means for the VAT, one record at least while the user describes it, which starts with what the lines
     * say.
     */
    @Property.array({
        displayName: () => getVatLabels().records,
        display: entry => JournalEntryVatUtilities.isDescribed(entry),
        minItems: 1,
        items: {
            type: 'object',
            cls: () => JournalEntryVatRecord,
            displayStyle: 'rows',
            divided: true,
            addLabel: () => getVatLabels().addRecord
        },
        defaultWidths: [12, 12, 12]
    })
    vatRecords?: JournalEntryVatRecord[];

    /**
     * What the VAT of something sold is on an account the posting rules name for no VAT rate, by the name of an answer of the
     * api, which only shows where nothing else says it. One whose VAT the lines need to book keeps the entry from being
     * posted.
     */
    @Property.custom<JournalEntry, string>({
        // its field shows the question of the api
        displayName: () => getVatLabels().vatOfEntry,
        component: async () => (await import('./journal-entry-vat-trade-field.component')).JournalEntryVatTradeFieldComponent,
        display: entry => JournalEntryVatUtilities.findOpenSale(entry) != undefined,
        defaultWidths: [12, 12, 12]
    })
    vatOfSale?: string;

    /**
     * What was sold exempt from VAT, by its name, which only shows where a return states some of it apart. Empty for anything
     * else.
     */
    @Property.string({
        displayName: () => getVatLabels().saleKind,
        description: () => getVatLabels().statedKindHint,
        display: entry => JournalEntryVatUtilities.resolveStatedKinds(entry).length > 0,
        displayStyle: 'dropdown',
        options: entry => JournalEntryVatSaleUtilities.resolveOptions(JournalEntryVatUtilities.resolveStatedKinds(entry)),
        required: false,
        defaultWidths: [12, 12, 12]
    })
    vatStatedKind?: string;

    /**
     * What the VAT of something bought is that the entry pays or owes, by the name of an answer of the api, which only shows
     * where nothing else says it. One that needs an expense keeps the entry from being posted.
     */
    @Property.custom<JournalEntry, string>({
        displayName: () => getVatLabels().vatOfEntry,
        component: async () => (await import('./journal-entry-vat-trade-field.component')).JournalEntryVatTradeFieldComponent,
        display: entry => JournalEntryVatUtilities.findOpenPurchase(entry) != undefined,
        defaultWidths: [12, 12, 12]
    })
    vatOfPurchase?: string;

    // what the form is opened with and holds beside, which isn't posted.
    /**
     * What the books say about the VAT, which JournalEntryService.resolveVatBooks loads. The form says nothing about it
     * without them.
     */
    vatBooks?: JournalEntryVatBooks;

    /**
     * The accounts that hold VAT on the day of the entry, of which a record of the VAT chooses one that fits what it says.
     */
    vatAccounts?: JournalEntryVatAccount[];

    /**
     * The day a posted entry was posted, undefined for a new one. Its lines stay as they are.
     */
    postedOn?: Date;
}

/**
 * Resolves the sums of both sides of the lines of an entry and their difference, in its currency, as the summary of its
 * lines, which the form resolves in its injection context.
 * @param entry - The values of the form.
 * @returns The sums and their difference, or nothing without a currency.
 */
function resolveSummary(entry: Partial<JournalEntry>): ArraySummaryItem[] {
    const currency: JournalEntryCurrency | undefined = JournalEntryUtilities.resolveCurrency(entry.currency, inject(LOCALE_ID));
    if (currency == undefined) {
        return [];
    }
    const labels: BookkeepingEntryFormLabels = getLabels();
    const { debit, credit }: JournalEntrySums = JournalEntryUtilities.resolveSums(entry.lines ?? [], currency.fractionDigits);
    return [
        { label: labels.totalDebit, value: JournalEntryUtilities.formatMinorUnits(debit, currency) },
        { label: labels.totalCredit, value: JournalEntryUtilities.formatMinorUnits(credit, currency) },
        { label: labels.difference, value: JournalEntryUtilities.formatMinorUnits(Math.abs(debit - credit), currency) }
    ];
}

/**
 * Gets the texts of the form of an entry, as a text of the form runs in its injection context.
 * @returns The texts of the form.
 */
function getLabels(): BookkeepingEntryFormLabels {
    return inject(BOOKKEEPING_CONFIG).labels.entryForm;
}

/**
 * Gets the common texts of the books of the app, as a text of the form runs in its injection context.
 * @returns The common texts.
 */
function getCommonLabels(): BookkeepingCommonLabels {
    return inject(BOOKKEEPING_CONFIG).labels.common;
}

/**
 * Gets the texts of the VAT of the app, as a text of the form runs in its injection context.
 * @returns The texts of the VAT.
 */
function getVatLabels(): BookkeepingVatLabels {
    return inject(BOOKKEEPING_CONFIG).labels.vat;
}