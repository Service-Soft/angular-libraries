import { Component, computed, Signal } from '@angular/core';
import { VatReason, VatReasonComponent } from '@service-soft/ngx-bookkeeping/vat-reason';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { ExpenseModel } from 'zibri-contract';

import { type VatQuestionAnswer } from './vat-question-answer.model';

/**
 * What the amounts of a recorded expense are, like why its document states no VAT, asked for the country of its supplier. Only
 * used by the open questions.
 */
@Component({
    selector: 'ngx-vat-question-reason-field',
    templateUrl: './vat-question-reason-field.component.html',
    imports: [VatReasonComponent],
    host: { class: 'contents' }
})
export class VatQuestionReasonFieldComponent extends BaseEntityFieldDirective<VatQuestionAnswer, VatReason> {
    /**
     * The VAT rate that is asked about.
     */
    protected readonly rates: Signal<number[]> = computed(() => [this.entity().rate ?? 0]);

    /**
     * The day by which the VAT is judged: the last one of the work, or the one of the document.
     */
    protected readonly day: Signal<Date | undefined> = computed(() => {
        const expense: ExpenseModel | undefined = this.entity().expense;
        return expense?.performanceEnd ?? expense?.documentDate;
    });
}