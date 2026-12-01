import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    BookkeepingFiscalYearsLabels,
    BookkeepingService,
    FISCAL_YEAR_FILING_RESOLVER,
    FiscalYearFilingResolver } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { LoadingDirective } from '@service-soft/ui/loading';
import { FiscalYearReopeningResultModel } from 'zibri-contract';

import { FiscalYearReopeningDialogData } from './fiscal-year-reopening-dialog-data.model';

// the longest reason the api takes
const MAX_REASON_LENGTH: number = 500;

/**
 * Reopens a closed fiscal year once the user gave the reason, which is required, after saying what reopening does and
 * keeps. Whether its accounts are filed comes from the FiscalYearFilingResolver provided, like the E-Bilanz: a filed
 * fiscal year is reopened only to correct them, which the user confirms with a checkbox that is required then. Without
 * a resolver, the user says it. The api asks for a second factor. A refusal of the api, like while the next fiscal
 * year is closed, shows its message in the dialog, which closes with what reopening posted once it did. Only used by
 * the fiscal years.
 */
@Component({
    selector: 'ngx-fiscal-year-reopening-dialog',
    templateUrl: './fiscal-year-reopening-dialog.component.html',
    imports: [ButtonComponent, CalloutComponent, FormComponent, InputBooleanComponent, InputTextareaComponent, LoadingDirective]
})
export class FiscalYearReopeningDialogComponent {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly filingResolver: FiscalYearFilingResolver | undefined = inject(FISCAL_YEAR_FILING_RESOLVER);

    /**
     * The fiscal year to reopen.
     */
    protected readonly data: FiscalYearReopeningDialogData = inject<FiscalYearReopeningDialogData>(DIALOG_DATA);

    /**
     * The dialog, to close it with what reopening posted.
     */
    protected readonly dialogRef: DialogRef<FiscalYearReopeningResultModel> = inject<DialogRef<FiscalYearReopeningResultModel>>(DialogRef);

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = inject(BOOKKEEPING_CONFIG).labels.fiscalYears;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = inject(BOOKKEEPING_CONFIG).labels.common;

    /**
     * The longest reason the api takes.
     */
    protected readonly maxReasonLength: number = MAX_REASON_LENGTH;

    // undefined without a resolver, and while it couldn't tell, which the user then says
    private readonly filing: ResourceRef<boolean | undefined> = resource({
        loader: async () => await this.filingResolver?.resolveFiled(this.data.fiscalYear.id)
    });

    /**
     * Whether the accounts of the fiscal year are filed, undefined while that isn't known.
     */
    protected readonly filed: Signal<boolean | undefined> = computed(() => this.filing.hasValue() ? this.filing.value() : undefined);

    /**
     * Whether it is loading whether they are filed.
     */
    protected readonly loadingFiled: Signal<boolean> = computed(() => this.filing.isLoading());

    /**
     * Why it is reopened.
     */
    protected readonly reason: WritableSignal<string> = signal('');

    /**
     * Whether the reopening corrects accounts already filed.
     */
    protected readonly forCorrection: WritableSignal<boolean> = signal(false);

    /**
     * Whether the fiscal year is being reopened.
     */
    protected readonly reopening: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused it, its paragraphs one per line, or undefined while it refused none.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Reopens the fiscal year, which the form only submits with a reason, and for filed accounts with the checkbox.
     */
    protected async reopen(): Promise<void> {
        // while it isn't known whether its accounts are filed, it isn't known whether the reopening corrects them
        if (this.loadingFiled()) {
            return;
        }
        this.reopening.set(true);
        this.error.set(undefined);
        try {
            // the api asks for the second factor of the user, which the interceptor of the auth of the app asks for.
            // Not filed, it is reopened without forCorrection, which the api refuses then.
            const forCorrection: boolean = this.filed() === false ? false : this.forCorrection();
            const reopening: FiscalYearReopeningResultModel = await this.bookkeepingService.reopenFiscalYear(
                this.data.fiscalYear.id,
                { reason: this.reason().trim(), forCorrection }
            );
            this.dialogRef.close(reopening);
        }
        catch (error) {
            // a refusal of the api is the answer, like while a later fiscal year is closed. Anything else is a mistake,
            // which goes on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.reopening.set(false);
        }
    }
}