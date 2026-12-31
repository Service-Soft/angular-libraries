import { Component, inject } from '@angular/core';
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark';
import { BANK_CONFIG, BankTransactionsLabels } from '@service-soft/ngx-bank/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';

import { TransactionDetailsComponent } from './transaction-details.component';
import { TransactionDialogData } from './transaction-dialog-data.model';

/**
 * A transaction opened from the table of the transactions, in a dialog: what the bank says of it, its matches and its
 * matching. The table loads again on its own once a match changed.
 */
@Component({
    selector: 'ngx-bank-transaction-dialog',
    templateUrl: './transaction-dialog.component.html',
    imports: [IconComponent, ButtonComponent, TransactionDetailsComponent]
})
export class TransactionDialogComponent {
    /**
     * The icon of the button that closes the dialog.
     */
    protected readonly closeIcon: IconDefinition = faXmark;

    /**
     * The transaction and its heading.
     */
    protected readonly data: TransactionDialogData = inject<TransactionDialogData>(DIALOG_DATA);

    /**
     * The dialog, to close it.
     */
    protected readonly dialogRef: DialogRef<void> = inject<DialogRef<void>>(DialogRef);

    /**
     * The texts of the transactions.
     */
    protected readonly labels: BankTransactionsLabels = inject(BANK_CONFIG).labels.transactions;
}