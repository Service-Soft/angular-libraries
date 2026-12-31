import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { BANK_CONFIG, BankConfig, BankTransactionsLabels } from '@service-soft/ngx-bank/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';

import { TransactionMatchView } from './transaction-match-view.model';

/**
 * A match of a transaction, with the button that reverses it. Only used by the details of a transaction.
 */
@Component({
    selector: 'ngx-bank-transaction-match',
    templateUrl: './transaction-match.component.html',
    imports: [BadgeComponent, ButtonComponent],
    host: { class: 'contents' }
})
export class TransactionMatchComponent {
    private readonly config: BankConfig = inject(BANK_CONFIG);

    /**
     * The match.
     */
    readonly match: InputSignal<TransactionMatchView> = input.required<TransactionMatchView>();

    /**
     * Emits when the user wants to reverse the match.
     */
    readonly reversing: OutputEmitterRef<void> = output<void>();

    /**
     * Emits when the user wants the document of the target of the match, like the pdf of an invoice.
     */
    readonly downloading: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the transactions.
     */
    protected readonly labels: BankTransactionsLabels = this.config.labels.transactions;
}