import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingJournalLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { JournalEntryDetailsModel } from 'zibri-contract';

import { JournalEntryReversalDialogData } from './journal-entry-reversal-dialog-data.model';

/**
 * Asks for the day and the reason of reversing an entry, and reverses it once the user confirms with both. It stays
 * open with the message of the api when the api refuses, like for a day of a closed fiscal year, and closes with the
 * reversal once it is posted. Only used by the journal.
 */
@Component({
    selector: 'ngx-journal-entry-reversal-dialog',
    templateUrl: './journal-entry-reversal-dialog.component.html',
    imports: [ButtonComponent, CalloutComponent, FormComponent, InputDateComponent, InputStringComponent]
})
export class JournalEntryReversalDialogComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    /**
     * The entry to reverse.
     */
    protected readonly data: JournalEntryReversalDialogData = inject<JournalEntryReversalDialogData>(DIALOG_DATA);

    /**
     * The dialog, to close it with the reversal.
     */
    protected readonly dialogRef: DialogRef<JournalEntryDetailsModel> = inject<DialogRef<JournalEntryDetailsModel>>(DialogRef);

    /**
     * The texts of the journal.
     */
    protected readonly labels: BookkeepingJournalLabels = this.config.labels.journal;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The day the reversal is booked on, today at first.
     */
    protected readonly postingDate: WritableSignal<Date | undefined> = signal(new Date());

    /**
     * Why the entry is reversed, the text of the reversal.
     */
    protected readonly reason: WritableSignal<string> = signal('');

    /**
     * Whether the reversal is being sent.
     */
    protected readonly reversing: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused the reversal, its paragraphs one per line, or undefined while it refused none.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Reverses the entry, which the form only submits with a day and a reason.
     */
    protected async reverse(): Promise<void> {
        const postingDate: Date | undefined = this.postingDate();
        if (postingDate == undefined) {
            return;
        }
        this.reversing.set(true);
        this.error.set(undefined);
        try {
            this.dialogRef.close(await this.bookkeepingService.reverseEntry(this.data.id, {
                postingDate: BookkeepingDayUtilities.resolveDay(postingDate),
                text: this.reason().trim()
            }));
        }
        catch (error) {
            // a refusal of the api is the answer to the reversal, anything else a mistake for the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.reversing.set(false);
        }
    }
}
