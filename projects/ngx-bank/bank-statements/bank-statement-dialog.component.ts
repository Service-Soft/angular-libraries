import { Component, computed, ErrorHandler, inject, Signal, signal, TemplateRef, viewChild, WritableSignal } from '@angular/core';
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark';
import { BankFileUtilities, BankStatementsLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { ButtonComponent } from '@service-soft/ui/button';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { LinkComponent } from '@service-soft/ui/link';

import { BankStatementDialogData } from './bank-statement-dialog-data.model';
import { BankStatementTransaction } from './bank-statement-transaction.entity';
import { BankStatementTransactionService } from './bank-statement-transaction.service';

/**
 * A statement opened from the table of the statements, in a dialog: the account it is of, its period, balances, format
 * and file, and the transactions first imported with it, a page at a time.
 */
@Component({
    selector: 'ngx-bank-statement-dialog',
    templateUrl: './bank-statement-dialog.component.html',
    imports: [ButtonComponent, DataListComponent, EntityTableComponent, IconComponent, LinkComponent],
    // here rather than in the root, so it reads with the BankService of the view that opened the dialog.
    providers: [BankStatementTransactionService]
})
export class BankStatementDialogComponent extends BankViewDirective {
    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly fileLink: Signal<TemplateRef<unknown>> = viewChild.required<TemplateRef<unknown>>('fileLink');

    /**
     * The icon of the button that closes the dialog.
     */
    protected readonly closeIcon: IconDefinition = faXmark;

    /**
     * The statement and its account.
     */
    protected readonly data: BankStatementDialogData = inject<BankStatementDialogData>(DIALOG_DATA);

    /**
     * The dialog, to close it.
     */
    protected readonly dialogRef: DialogRef<void> = inject<DialogRef<void>>(DialogRef);

    /**
     * The texts of the statements.
     */
    protected readonly labels: BankStatementsLabels = this.config.labels.statements;

    /**
     * Reads the transactions of the statement.
     */
    protected readonly transactionService: BankStatementTransactionService = inject(BankStatementTransactionService);

    /**
     * How many transactions a page has.
     */
    protected readonly pageSize: WritableSignal<number> = signal(this.config.pageSize);

    /**
     * What the statement holds beside its transactions.
     */
    protected readonly details: Signal<DataListItem[]> = computed(() => this.resolveDetails(this.fileLink()));

    /**
     * The columns of the table of the transactions, the amount with its currency.
     */
    protected readonly transactionColumns: EntityTableColumnInput<BankStatementTransaction>[] = [
        { key: 'bookingDate', value: transaction => this.formatDay(transaction.bookingDate) },
        { key: 'counterpartyName', value: transaction => transaction.counterpartyName ?? '' },
        { key: 'remittanceInformation', value: transaction => transaction.remittanceInformation ?? '' },
        { key: 'amount', value: transaction => this.formatAmount(transaction.amount, transaction.currency), align: 'end' }
    ];

    /**
     * Downloads the file the statement was imported from. A failure goes to the ErrorHandler.
     */
    protected async download(): Promise<void> {
        const { statement } = this.data;
        try {
            const fallbackName: string = statement.file?.name ?? statement.bankStatementId;
            BankFileUtilities.save(await this.bankService.resolveStatementFile(statement.id, fallbackName));
        }
        catch (error) {
            this.errorHandler.handleError(error);
        }
    }

    private resolveDetails(fileLink: TemplateRef<unknown>): DataListItem[] {
        const { statement, account } = this.data;
        return [
            ...account == undefined
                ? []
                : [{ label: this.commonLabels.account, value: `${account.name} (${this.formatIban(account.iban)})` }],
            { label: this.commonLabels.period, value: this.formatPeriod(statement.periodStart, statement.periodEnd) },
            { label: this.commonLabels.openingBalance, value: this.formatAmount(statement.openingBalance, statement.currency) },
            { label: this.commonLabels.closingBalance, value: this.formatAmount(statement.closingBalance, statement.currency) },
            { label: this.labels.importedAt, value: this.formatDate(statement.importedAt) },
            { label: this.labels.format, value: statement.format },
            ...statement.file == undefined ? [] : [{ label: this.labels.file, value: fileLink }]
        ];
    }
}