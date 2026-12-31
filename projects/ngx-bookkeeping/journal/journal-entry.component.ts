import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingJournalLabels, BookkeepingSourceDocument } from '@service-soft/ngx-bookkeeping/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';

import { JournalEntryReceiptsComponent } from './journal-entry-receipts.component';
import { JournalEntryView } from './journal-entry-view.model';
import { JournalReceiptView } from './journal-receipt-view.model';

/**
 * An entry of the journal with its lines and its receipts, and the buttons that reverse it, download a receipt, and add
 * and remove one. Only used by the journal.
 */
@Component({
    selector: 'ngx-journal-entry',
    templateUrl: './journal-entry.component.html',
    imports: [BadgeComponent, ButtonComponent, ScrollRegionDirective, JournalEntryReceiptsComponent],
    host: { class: 'grid gap-2' }
})
export class JournalEntryComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * The entry.
     */
    readonly entry: InputSignal<JournalEntryView> = input.required<JournalEntryView>();

    /**
     * Emits when the user wants to reverse the entry.
     */
    readonly reversing: OutputEmitterRef<void> = output<void>();

    /**
     * Emits the file the user chose as a receipt of the entry.
     */
    readonly addingReceipt: OutputEmitterRef<File> = output<File>();

    /**
     * Emits the file the user chose as the proof that the goods of the entry arrived or left.
     */
    readonly addingDeliveryProof: OutputEmitterRef<File> = output<File>();

    /**
     * Emits the receipt the user says of that it is such a proof, or that it isn't one after all.
     */
    readonly changingDeliveryProof: OutputEmitterRef<JournalReceiptView> = output<JournalReceiptView>();

    /**
     * Emits the receipt the user wants to download.
     */
    readonly downloadingReceipt: OutputEmitterRef<JournalReceiptView> = output<JournalReceiptView>();

    /**
     * Emits the receipt the user wants to remove.
     */
    readonly removingReceipt: OutputEmitterRef<JournalReceiptView> = output<JournalReceiptView>();

    /**
     * Emits the document of what posted the entry once the user wants to download it.
     */
    readonly downloadingSourceDocument: OutputEmitterRef<BookkeepingSourceDocument> = output<BookkeepingSourceDocument>();

    /**
     * The texts of the journal.
     */
    protected readonly labels: BookkeepingJournalLabels = this.config.labels.journal;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;
}