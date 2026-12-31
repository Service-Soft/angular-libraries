import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, BookkeepingContinuity, BookkeepingContinuityUtilities, BookkeepingPerformanceUtilities, BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { InvoiceReplacementUtilities } from '@service-soft/ngx-bookkeeping/invoice-replacement';
import { VatReason, VatReasonUtilities } from '@service-soft/ngx-bookkeeping/vat-reason';
import { Property, ValidateCustom } from '@service-soft/ngx-entity/entity';
import { ExpenseModel, VatQuestionKind } from 'zibri-contract';

/**
 * The answer to an open question about the VAT that needs a few values, which shows only the fields of its question. Only
 * used by the open questions.
 */
@ValidateCustom<VatQuestionAnswer>(answer => {
    return answer.kind === VatQuestionKind.PERFORMANCE && BookkeepingPerformanceUtilities.isEndInvalid(answer)
        ? [{ property: 'performanceEnd', code: 'performanceEndInvalid', message: getCommonLabels().performanceEndInvalid }]
        : [];
})
export class VatQuestionAnswer {
    /**
     * What is asked, which the form is opened with.
     */
    kind?: VatQuestionKind;

    /**
     * The numbers of the cancelled invoices offered, which the form is opened with.
     */
    offeredNumbers?: string[];

    /**
     * The VAT rate in percent of the amounts asked about, which the form is opened with, 0 for those without VAT.
     */
    rate?: number;

    /**
     * The expense that is asked about, which the form is opened with, undefined while it loads and for another question.
     */
    expense?: ExpenseModel;

    /**
     * The id of the invoice that is asked about, which the form is opened with, undefined for another question.
     */
    invoiceId?: string;

    /**
     * The day the document of an expense was received.
     */
    @Property.date({
        displayName: () => getLabels().receivedOn,
        description: () => getLabels().receivedOnHint,
        display: answer => answer.kind === VatQuestionKind.RECEIVED,
        before: () => new Date(),
        defaultWidths: [4, 6, 12]
    })
    receivedOn?: Date;

    /**
     * The first day of what an expense pays for.
     */
    @Property.date({
        displayName: () => getCommonLabels().performanceStart,
        description: () => getLabels().performanceStartHint,
        display: answer => answer.kind === VatQuestionKind.PERFORMANCE,
        defaultWidths: [4, 6, 12]
    })
    performanceStart?: Date;

    /**
     * The last day of what an expense pays for, empty for something done on one day.
     */
    @Property.date({
        displayName: () => getCommonLabels().performanceEnd,
        description: () => getCommonLabels().performanceEndHint,
        display: answer => answer.kind === VatQuestionKind.PERFORMANCE,
        required: false,
        defaultWidths: [4, 6, 12]
    })
    performanceEnd?: Date;

    /**
     * Whether what an expense pays for was supplied all the time or finished at the end.
     */
    @Property.string({
        displayName: () => getCommonLabels().continuity,
        display: answer => answer.kind === VatQuestionKind.CONTINUITY,
        displayStyle: 'dropdown',
        options: () => BookkeepingContinuityUtilities.resolveOptions(),
        defaultWidths: [6, 6, 12]
    })
    continuity?: BookkeepingContinuity;

    /**
     * What the amounts of an expense are, like why its document states no VAT.
     */
    @Property.custom<VatQuestionAnswer, VatReason>({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.expenses.vatReason,
        component: async () => (await import('./vat-question-reason-field.component')).VatQuestionReasonFieldComponent,
        // the answers depend on its supplier and its day
        display: answer => answer.kind === VatQuestionKind.PURCHASE && answer.expense != undefined,
        required: false,
        isEqual: (a, b) => VatReasonUtilities.isSame(a, b),
        defaultWidths: [12, 12, 12]
    })
    vatReason?: VatReason;

    /**
     * What was sold with each item of an invoice that charges no VAT, in the order the api asks about them.
     */
    @Property.custom<VatQuestionAnswer, (string | undefined)[]>({
        displayName: () => getLabels().saleKind,
        component: async () => (await import('./vat-question-sale-field.component')).VatQuestionSaleFieldComponent,
        display: answer => answer.kind === VatQuestionKind.SALE,
        required: false,
        defaultWidths: [12, 12, 12]
    })
    saleKinds?: (string | undefined)[];

    /**
     * Why the customer of an invoice is a business although the check of its VAT ID says otherwise.
     */
    @Property.string({
        displayName: () => getLabels().vatNumberExplanation,
        description: () => getLabels().vatNumberExplanationHint,
        display: answer => answer.kind === VatQuestionKind.VAT_NUMBER,
        displayStyle: 'textarea',
        maxLength: 500,
        defaultWidths: [12, 12, 12]
    })
    explanation?: string;

    /**
     * The VAT ID the customer of something sold without VAT told later.
     */
    @Property.string({
        displayName: () => getLabels().customerVatNumber,
        display: answer => answer.kind === VatQuestionKind.SALE_VAT_NUMBER,
        defaultWidths: [6, 6, 12]
    })
    vatNumber?: string;

    /**
     * Which cancelled invoice an invoice replaces: one offered, none, or others.
     */
    @Property.string({
        displayName: () => getLabels().replaces,
        display: answer => answer.kind === VatQuestionKind.REPLACEMENT,
        displayStyle: 'dropdown',
        options: answer => InvoiceReplacementUtilities.resolveOptions(answer.offeredNumbers ?? [], getLabels()),
        defaultWidths: [6, 6, 12]
    })
    replaces?: string;

    /**
     * The numbers of the invoices it replaces, where the user names them.
     */
    @Property.array({
        displayName: () => getLabels().replacedInvoiceNumbers,
        description: () => getLabels().replacedInvoiceNumbersHint,
        display: answer => answer.kind === VatQuestionKind.REPLACEMENT && InvoiceReplacementUtilities.isOther(answer.replaces),
        minItems: 1,
        items: { type: 'string', loadOptions: async answer => await Promise.resolve(answer.offeredNumbers ?? []) },
        defaultWidths: [6, 6, 12]
    })
    replacedNumbers?: string[];
}

/**
 * Gets the texts of the VAT, as a text of the form runs in its injection context.
 * @returns The texts of the VAT.
 */
function getLabels(): BookkeepingVatLabels {
    return inject(BOOKKEEPING_CONFIG).labels.vat;
}

/**
 * Gets the common texts of the books of the app, as a text of the form runs in its injection context.
 * @returns The common texts.
 */
function getCommonLabels(): BookkeepingCommonLabels {
    return inject(BOOKKEEPING_CONFIG).labels.common;
}