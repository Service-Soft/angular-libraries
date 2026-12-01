import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, InputSignal, output, OutputEmitterRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, E_BILANZ_CONFIG, EBilanzConfig, EBilanzFilingLabels, EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { EBilanzStateModel } from 'zibri-contract';

import { EBilanzActionView } from './e-bilanz-action-view.model';
import { EBilanzOutcome } from './e-bilanz-outcome.model';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * The step that sends the latest preparation of an E-Bilanz as a test, which the tax administration checks and doesn't
 * keep, once the user presses its button. The button is disabled with why and how to enable it, like while the app
 * can't send it. Whoever files the E-Bilanz by hand goes on without a test. What the tax administration answered is
 * emitted on `outcome`. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-test',
    templateUrl: './e-bilanz-test.component.html',
    imports: [ButtonComponent],
    host: { class: 'grid gap-3' }
})
export class EBilanzTestComponent {
    private readonly config: EBilanzConfig = inject(E_BILANZ_CONFIG);

    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    /**
     * The E-Bilanz of the fiscal year.
     */
    readonly state: InputSignal<EBilanzStateModel> = input.required<EBilanzStateModel>();

    /**
     * Whether to say that sending needs the certificate as well, to a user who uploads it.
     */
    readonly certificateMissing: InputSignal<boolean> = input.required<boolean>();

    /**
     * What the ids of the E-Bilanz start with, unique on the page.
     */
    readonly idPrefix: InputSignal<string> = input.required<string>();

    /**
     * Emits what the test was answered with.
     */
    readonly outcome: OutputEmitterRef<EBilanzOutcome> = output<EBilanzOutcome>();

    /**
     * The texts of sending the E-Bilanz.
     */
    protected readonly labels: EBilanzFilingLabels = this.config.labels.filing;

    private readonly commonLabels: BookkeepingCommonLabels = inject(BOOKKEEPING_CONFIG).labels.common;

    /**
     * Whether the test is being sent.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * Whether sending as a test is disabled, and why.
     */
    protected readonly testAction: Signal<EBilanzActionView> = computed(() => {
        const state: EBilanzStateModel = this.state();
        const reason: string | undefined = EBilanzViewUtilities.findTransmitterReason(state, this.config.labels, this.certificateMissing())
            ?? EBilanzViewUtilities.findPreparationReason(state, this.config.labels)
            ?? EBilanzViewUtilities.findTransmissionReason(state, true, this.config.labels);
        return { disabled: this.sending() || reason != undefined, reason, reasonId: `${this.idPrefix()}-test-reason` };
    });

    /**
     * Starts sending the latest preparation as a test, which the api sends in the background. The E-Bilanz shows its
     * result once it has one.
     */
    protected async transmitTest(): Promise<void> {
        this.sending.set(true);
        try {
            await this.eBilanzService.transmitTest(this.state().fiscalYearId);
            this.outcome.emit({ kind: 'announcement', message: this.labels.sendingStarted, messages: [], recorded: true });
        }
        catch (error) {
            // a refusal of the api is the answer, like without a certificate. Anything else is a mistake, which goes on
            // to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            const message: string = ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed;
            this.outcome.emit({ kind: 'error', message, messages: [], recorded: false });
        }
        finally {
            this.sending.set(false);
        }
    }
}