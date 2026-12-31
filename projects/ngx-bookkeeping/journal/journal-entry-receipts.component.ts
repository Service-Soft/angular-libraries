import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons/faTrashCan';
import { BOOKKEEPING_CONFIG, BookkeepingJournalLabels, BookkeepingSourceDocument } from '@service-soft/ngx-bookkeeping/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';

import { JournalEntryView } from './journal-entry-view.model';
import { JournalReceiptView } from './journal-receipt-view.model';

/**
 * The receipts of an entry of the journal, with the document of what posted it first, and the buttons that download
 * one, and add and remove a receipt. Only used by the entry of the journal.
 */
@Component({
    selector: 'ngx-journal-entry-receipts',
    templateUrl: './journal-entry-receipts.component.html',
    imports: [BadgeComponent, IconComponent, ButtonComponent],
    host: { class: 'flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm' }
})
export class JournalEntryReceiptsComponent {
    /**
     * The icon of the buttons that remove a receipt.
     */
    protected readonly removeIcon: IconDefinition = faTrashCan;

    /**
     * The entry.
     */
    readonly entry: InputSignal<JournalEntryView> = input.required<JournalEntryView>();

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
     * The types of files the picker of a receipt offers.
     */
    protected readonly receiptTypes: string = 'application/pdf,image/*';

    /**
     * The texts of the journal.
     */
    protected readonly labels: BookkeepingJournalLabels = inject(BOOKKEEPING_CONFIG).labels.journal;

    /**
     * Emits the file the user chose in the picker, and empties it, so the same file can be chosen again.
     * @param picker - The file input.
     * @param adding - The output that emits it.
     */
    protected chooseReceipt(picker: HTMLInputElement, adding: OutputEmitterRef<File>): void {
        const file: File | undefined = picker.files?.[0];
        if (file != undefined) {
            adding.emit(file);
        }
        picker.value = '';
    }
}