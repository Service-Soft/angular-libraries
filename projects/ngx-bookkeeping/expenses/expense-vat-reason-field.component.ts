import { Component, computed, Signal } from '@angular/core';
import { BookkeepingPerformanceUtilities } from '@service-soft/ngx-bookkeeping/api';
import { VatReason, VatReasonComponent } from '@service-soft/ngx-bookkeeping/vat-reason';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';

import { ExpenseVatReasonUtilities } from './expense-vat-reason.utilities';
import { type Expense } from './expense.entity';

/**
 * What the reasons of the items of an expense depend on: the country of its supplier, asked for where nothing says it, and the
 * reasons of its last documents, which it proposes. Only used by the form of an expense.
 */
@Component({
    selector: 'ngx-expense-vat-reason-field',
    templateUrl: './expense-vat-reason-field.component.html',
    imports: [VatReasonComponent],
    host: { class: 'contents' }
})
export class ExpenseVatReasonFieldComponent extends BaseEntityFieldDirective<Expense, VatReason> {
    /**
     * The day by which the VAT is judged.
     */
    protected readonly day: Signal<Date | undefined> = computed(() => {
        return BookkeepingPerformanceUtilities.resolvePerformedOn(this.entity(), this.entity().documentDate);
    });

    /**
     * The VAT rates of the items.
     */
    protected readonly rates: Signal<number[]> = computed(() => ExpenseVatReasonUtilities.resolveRates(this.entity()));
}