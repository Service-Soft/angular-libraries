import { Component, inject, signal, WritableSignal } from '@angular/core';
import { ButtonComponent } from '@service-soft/ui/button';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';

import { ConfirmDialogData } from './confirm-dialog-data.model';
import { DIALOG_DATA } from './dialog-data.provider';
import { DialogRef } from './dialog-ref.model';

/**
 * A question to confirm or cancel, opened with the DialogService:
 * `dialogService.open<boolean>(ConfirmDialogComponent, data).closed`, which resolves with true when the user
 * confirmed. Cancel gets focus first, so pressing enter right away never does anything that can't be undone. With a
 * confirmation, the user checks it before they can confirm.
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
}