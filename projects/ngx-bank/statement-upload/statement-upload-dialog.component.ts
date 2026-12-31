import { Component, inject } from '@angular/core';
import { BANK_CONFIG, BankStatementUploadLabels } from '@service-soft/ngx-bank/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';

import { StatementUploadComponent } from './statement-upload.component';

/**
 * The upload of a statement in a dialog, opened with the DialogService:
 * `dialogService.open(StatementUploadDialogComponent, accountId, { size: 'lg' })`, with the id of the account to
 * import into first, like the one a view shows, or undefined for the first account. What was imported shows in the
 * dialog, which stays open until the user closes it; the views of the bank load again on their own.
 */
@Component({
    selector: 'ngx-bank-statement-upload-dialog',
    templateUrl: './statement-upload-dialog.component.html',
    imports: [ButtonComponent, StatementUploadComponent]
})
export class StatementUploadDialogComponent {
    /**
     * The account to import into first.
     */
    protected readonly accountId: string | undefined = inject<string | undefined>(DIALOG_DATA);

    /**
     * The dialog, to close it.
     */
    protected readonly dialogRef: DialogRef<void> = inject<DialogRef<void>>(DialogRef);

    /**
     * The texts of the upload.
     */
    protected readonly labels: BankStatementUploadLabels = inject(BANK_CONFIG).labels.upload;
}