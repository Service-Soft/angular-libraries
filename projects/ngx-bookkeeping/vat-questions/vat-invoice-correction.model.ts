import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingVatInvoiceCorrectionLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property, StringOption } from '@service-soft/ngx-entity/entity';
import { VatStatementProblem } from 'zibri-contract';

import { VatInvoiceCorrectionTotal } from './vat-invoice-correction-total.type';

/**
 * What the invoice in place of one that states its VAT wrongly says beside the VAT of its items, as the form of its dialog
 * asks for it. Only used by the open questions.
 */
export class VatInvoiceCorrection {
    /**
     * What is wrong with the VAT of the invoice, which the form is opened with.
     */
    problem?: VatStatementProblem | null;

    /**
     * What the customer pays by the new invoice.
     */
    @Property.string({
        displayName: () => getLabels().total,
        displayStyle: 'dropdown',
        options: correction => resolveTotalOptions(correction.problem),
        defaultWidths: [12, 12, 12]
    })
    total!: VatInvoiceCorrectionTotal;

    /**
     * The paragraphs before the items.
     */
    @Property.array({
        displayName: () => getLabels().textBeforeItems,
        required: false,
        allowDuplicates: true,
        items: { type: 'string', displayStyle: 'textarea' }
    })
    textBeforeItems?: string[];

    /**
     * The paragraphs after the items.
     */
    @Property.array({
        displayName: () => getLabels().textAfterItems,
        required: false,
        allowDuplicates: true,
        items: { type: 'string', displayStyle: 'textarea' }
    })
    textAfterItems?: string[];
}

/**
 * Resolves what the customer can pay: the same total, or the VAT more or less.
 * @param problem - What is wrong with the VAT of the invoice.
 * @returns The options.
 */
function resolveTotalOptions(problem: VatStatementProblem | null | undefined): StringOption[] {
    const labels: BookkeepingVatInvoiceCorrectionLabels = getLabels();
    return problem === VatStatementProblem.VAT_STATED
        ? [
            { label: labels.vatLess, description: labels.vatLessHint, value: 'CHANGED' },
            { label: labels.sameTotal, description: labels.sameTotalWithoutVatHint, value: 'KEPT' }
        ]
        : [
            { label: labels.sameTotal, description: labels.sameTotalWithVatHint, value: 'KEPT' },
            { label: labels.vatOnTop, description: labels.vatOnTopHint, value: 'CHANGED' }
        ];
}

/**
 * Gets the texts of the correction, as a text of the form runs in its injection context.
 * @returns The texts.
 */
function getLabels(): BookkeepingVatInvoiceCorrectionLabels {
    return inject(BOOKKEEPING_CONFIG).labels.vatInvoiceCorrection;
}
