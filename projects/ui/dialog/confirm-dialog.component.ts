import { Component, ErrorHandler, inject, signal, WritableSignal } from '@angular/core';
import { ButtonComponent } from '@service-soft/ui/button';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';

import { ConfirmDialogData } from './confirm-dialog-data.model';
import { DIALOG_DATA } from './dialog-data.provider';
import { DialogRef } from './dialog-ref.model';

/**
 * A question to confirm or cancel, opened with the DialogService:
 * `dialogService.open<boolean>(ConfirmDialogComponent, data).closed`, which resolves with true when the user
 * confirmed. Cancel gets focus first, so pressing enter right away never does anything that can't be undone. With a
 * confirmation, the user checks it before they can confirm. With a run, the dialog does what was confirmed itself, and
 * shows it in its confirm button.
 */
@Component({
    selector: 'ui-confirm-dialog',
    templateUrl: './confirm-dialog.component.html',
    imports: [ButtonComponent, InputBooleanComponent]
})
export class ConfirmDialogComponent {
    /**
     * What the dialog asks.
     */
    protected readonly data: ConfirmDialogData = inject<ConfirmDialogData>(DIALOG_DATA);

    /**
     * The dialog, to close it with the answer.
     */
    protected readonly dialogRef: DialogRef<boolean> = inject<DialogRef<boolean>>(DialogRef);

    /**
     * Whether the user checked the confirmation, which confirming waits for. Checked right away without one.
     */
    protected readonly confirmed: WritableSignal<boolean> = signal(this.data.confirmation == undefined);

    /**
     * Whether the run of the data runs, which the confirm button shows.
     */
    protected readonly running: WritableSignal<boolean> = signal(false);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * Closes the dialog with true, once the run of the data is done, if it has one.
     */
    protected async confirm(): Promise<void> {
        const run: (() => Promise<unknown>) | undefined = this.data.run;
        if (run == undefined) {
            this.dialogRef.close(true);
            return;
        }
        this.running.set(true);
        try {
            await this.dialogRef.keepOpenWhile(run());
            this.dialogRef.close(true);
        }
        catch (error) {
            // handed on rather than thrown, like the forms do with the errors of saving: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
        finally {
            this.running.set(false);
        }
    }
}