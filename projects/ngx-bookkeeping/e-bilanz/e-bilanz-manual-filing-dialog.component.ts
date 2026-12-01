import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, E_BILANZ_CONFIG, EBilanzFilingLabels, EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { InputFileComponent, InputFileValue } from '@service-soft/ui/input-file';
import { EBilanzFilingModel } from 'zibri-contract';

import { EBilanzManualFilingDialogData } from './e-bilanz-manual-filing-dialog-data.model';

/**
 * Asks for the transmission protocol of an E-Bilanz filed with another program, and records it as filed by hand once
 * the user confirms with the protocol, which is required. It stays open with the message of the api when the api
 * refuses, like for an E-Bilanz filed already, and closes with the record once it is recorded. Only used by the
 * E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-manual-filing-dialog',
    templateUrl: './e-bilanz-manual-filing-dialog.component.html',
    imports: [ButtonComponent, CalloutComponent, FormComponent, InputFileComponent]
})
export class EBilanzManualFilingDialogComponent {
    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    /**
     * The E-Bilanz to record.
     */
    protected readonly data: EBilanzManualFilingDialogData = inject<EBilanzManualFilingDialogData>(DIALOG_DATA);

    /**
     * The dialog, to close it with the record.
     */
    protected readonly dialogRef: DialogRef<EBilanzFilingModel> = inject<DialogRef<EBilanzFilingModel>>(DialogRef);

    /**
     * The texts of filing the E-Bilanz.
     */
    protected readonly labels: EBilanzFilingLabels = inject(E_BILANZ_CONFIG).labels.filing;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = inject(BOOKKEEPING_CONFIG).labels.common;

    /**
     * The protocol the user chose.
     */
    protected readonly files: WritableSignal<InputFileValue[]> = signal([]);

    /**
     * Whether the filing is being recorded.
     */
    protected readonly recording: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused the filing, its paragraphs one per line, or undefined while it refused none.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Records the E-Bilanz as filed by hand, which the form only submits with a protocol.
     */
    protected async record(): Promise<void> {
        const protocol: File | undefined = this.files().find(file => file instanceof File);
        if (protocol == undefined) {
            return;
        }
        this.recording.set(true);
        this.error.set(undefined);
        try {
            this.dialogRef.close(await this.eBilanzService.recordManualFiling(this.data.fiscalYearId, protocol));
        }
        catch (error) {
            // a refusal of the api is the answer to the filing, anything else a mistake for the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.recording.set(false);
        }
    }
}
