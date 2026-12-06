import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingExpensesLabels } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';

import { ExpenseView } from './expense-view.model';

/**
 * An expense of the list with the buttons that download its receipt, change, delete, record and correct it. Only used
 * by the expenses.
 */
@Component({
    selector: 'ngx-expense',
    templateUrl: './expense.component.html',
    imports: [ButtonComponent],
    host: { class: 'grid gap-2' }
})
export class ExpenseComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * The expense.
     */
    readonly expense: InputSignal<ExpenseView> = input.required<ExpenseView>();

    /**
     * Whether a change is being sent, which disables deleting and recording.
     */
    readonly sending: InputSignal<boolean> = input(false);

    /**
     * Emits when the user wants to download the receipt.
     */
    readonly downloadingReceipt: OutputEmitterRef<void> = output<void>();

    /**
     * Emits when the user wants to change the draft.
     */
    readonly editing: OutputEmitterRef<void> = output<void>();

    /**
     * Emits when the user wants to delete the draft.
     */
    readonly deleting: OutputEmitterRef<void> = output<void>();

    /**
     * Emits when the user wants to record the draft.
     */
    readonly recording: OutputEmitterRef<void> = output<void>();

    /**
     * Emits when the user wants to correct the recorded expense.
     */
    readonly correcting: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the expenses.
     */
    protected readonly labels: BookkeepingExpensesLabels = this.config.labels.expenses;
}