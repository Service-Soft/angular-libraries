import { Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { ExpenseModel } from 'zibri-contract';

import { ExpenseDialogData } from './expense-dialog-data.model';
import { ExpenseFormComponent } from './expense-form.component';

/**
 * The form of an expense in a dialog, which closes with the expense the api saved, or with nothing when the user
 * cancels.
 */
@Component({
    selector: 'ngx-expense-dialog',
    templateUrl: './expense-dialog.component.html',
    imports: [ExpenseFormComponent]
})
export class ExpenseDialogComponent {
    /**
     * The expense the dialog shows, and whether it corrects it.
     */
    protected readonly data: ExpenseDialogData = inject<ExpenseDialogData>(DIALOG_DATA);

    /**
     * Closes the dialog.
     */
    protected readonly dialogRef: DialogRef<ExpenseModel> = inject<DialogRef<ExpenseModel>>(DialogRef);
}