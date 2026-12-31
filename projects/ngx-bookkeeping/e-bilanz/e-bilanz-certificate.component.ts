import { Component,
    computed,
    ErrorHandler,
    inject,
    input,
    InputSignal,
    linkedSignal,
    output,
    OutputEmitterRef,
    Signal,
    signal,
    WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingConfig,
    E_BILANZ_CONFIG,
    EBilanzCertificateLabels,
    EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { EntityClass, EntityFile } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { EBilanzCertificateSettingsModel, ErrorResponseBody, ValidationProblem } from 'zibri-contract';

import { EBilanzCertificateUpload } from './e-bilanz-certificate-upload.entity';

/**
 * The ELSTER certificate the transmitter signs the E-Bilanz with, as the first step of sending it, which is named like
 * it: what it is for, and with `canManage` a form of ngx-entity with the certificate uploaded, by its name and size,
 * and its PIN, which uploads another one with its PIN, or saves only a PIN, like to correct a mistyped one. Replacing
 * a certificate asks first, as the old one can't be restored. The PIN is sent and never shown again; a PIN that
 * doesn't open the certificate shows the problem of the api at its field. A user who may not manage it reads whether
 * one is uploaded, and who uploads it. Only used by the E-Bilanz, which loads whether one is uploaded for a user who
 * may manage it.
 */
@Component({
    selector: 'ngx-e-bilanz-certificate',
    templateUrl: './e-bilanz-certificate.component.html',
    imports: [ButtonComponent, EntityFormComponent, FormComponent],
    host: { class: 'grid gap-3' }
})
export class EBilanzCertificateComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * Whether a certificate is uploaded, undefined while it loads.
     */
    readonly settings: InputSignal<EBilanzCertificateSettingsModel | undefined>
        = input.required<EBilanzCertificateSettingsModel | undefined>();

    /**
     * Whether it couldn't be loaded whether a certificate is uploaded.
     */
    readonly loadingFailed: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user may upload the certificate.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the transmitter has the certificate, which the view says to a user who may not manage it, for whom
     * whether it is uploaded and since when isn't loaded.
     */
    readonly configured: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits whether a certificate is uploaded once one was, or its PIN was saved, after which the E-Bilanz is loaded
     * again, which can be sent then.
     */
    readonly uploaded: OutputEmitterRef<EBilanzCertificateSettingsModel> = output<EBilanzCertificateSettingsModel>();

    /**
     * The texts of the certificate.
     */
    protected readonly labels: EBilanzCertificateLabels = inject(E_BILANZ_CONFIG).labels.certificate;

    /**
     * The form of the certificate and its PIN.
     */
    protected readonly entity: EntityClass<EBilanzCertificateUpload> = EBilanzCertificateUpload;

    /**
     * What the form holds: the certificate uploaded, until the user chooses another one, and a PIN the user enters.
     */
    protected readonly value: WritableSignal<Partial<EBilanzCertificateUpload>> = linkedSignal(() => ({
        certificate: this.settings()?.certificateFile ?? undefined
    }));

    /**
     * The certificate the user chose to upload, or undefined while the field shows the one uploaded.
     */
    private readonly chosen: Signal<File | undefined> = computed(() => {
        const certificate: EntityFile | undefined = this.value().certificate;
        return certificate instanceof File ? certificate : undefined;
    });

    /**
     * The name of the button that saves what the user changed: uploading a chosen certificate, or a PIN alone for
     * the one uploaded. Undefined while nothing changed, which hides it.
     */
    protected readonly submitLabel: Signal<string | undefined> = computed(() => {
        if (this.chosen() != undefined) {
            return this.labels.upload;
        }
        const enteredPin: boolean = (this.value().pin ?? '') !== '';
        return enteredPin && this.settings()?.certificateFile != undefined ? this.labels.savePin : undefined;
    });

    /**
     * Whether a certificate is uploaded, to a user who may not manage it, with who uploads it while none is.
     */
    protected readonly status: Signal<string> = computed(() => {
        return this.configured() ? this.labels.isUploaded : `${this.labels.noCertificate} ${this.labels.uploadedByManager}`;
    });

    /**
     * The problems of the values the api refused, like a PIN that doesn't open the certificate.
     */
    protected readonly problems: WritableSignal<ValidationProblem[]> = signal([]);

    /**
     * Whether the certificate is being uploaded.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * Uploads the certificate the user chose with its PIN, once the user confirmed replacing the one uploaded before,
     * which can't be restored, or saves a PIN alone for the one uploaded. The problems of values the api refused show
     * at their fields; any other refusal goes to the ErrorHandler of the app, while the form keeps what the user entered.
     */
    protected async save(): Promise<void> {
        const certificate: File | undefined = this.chosen();
        const pin: string = this.value().pin ?? '';
        if (pin === '' || (certificate != undefined && !await this.confirmReplacing())) {
            return;
        }
        this.problems.set([]);
        this.saving.set(true);
        try {
            // sending goes on to the step to do then, which says that it worked
            this.uploaded.emit(await this.eBilanzService.updateCertificate(certificate, pin));
        }
        catch (error) {
            const body: ErrorResponseBody | undefined = ErrorResponseUtilities.findErrorResponseBody(error);
            if (body?.problems == undefined || body.problems.length === 0) {
                this.errorHandler.handleError(error);
                return;
            }
            this.problems.set(body.problems);
        }
        finally {
            this.saving.set(false);
        }
    }

    // a first certificate needs no question
    private async confirmReplacing(): Promise<boolean> {
        if (this.settings()?.certificateFile == undefined) {
            return true;
        }
        return await this.dialogService.confirm(ConfirmDialogComponent, {
            title: this.labels.replaceTitle,
            paragraphs: [this.labels.replaceText],
            confirmButtonLabel: this.labels.replace,
            cancelButtonLabel: this.config.labels.common.cancel,
            confirmButtonColor: 'error'
        });
    }
}