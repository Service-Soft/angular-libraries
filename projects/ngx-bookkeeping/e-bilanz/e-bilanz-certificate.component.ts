import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, InputSignal, LOCALE_ID, output, OutputEmitterRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    E_BILANZ_CONFIG,
    EBilanzCertificateLabels,
    EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputFileComponent, InputFileValue } from '@service-soft/ui/input-file';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { EBilanzCertificateSettingsModel } from 'zibri-contract';

/**
 * The ELSTER certificate the transmitter signs the E-Bilanz with: whether one is uploaded and since when, and with
 * `canManage` uploading a new one with its PIN. The PIN is sent once and never shown again, and the input forgets it
 * once the certificate is uploaded. Only used by the E-Bilanz, which loads whether one is uploaded.
 */
@Component({
    selector: 'ngx-e-bilanz-certificate',
    templateUrl: './e-bilanz-certificate.component.html',
    imports: [ButtonComponent, CalloutComponent, FormComponent, HeadingComponent, InputFileComponent, InputStringComponent],
    host: { class: 'grid gap-3' }
})
export class EBilanzCertificateComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly injector: Injector = inject(Injector);

    private readonly message: Signal<ElementRef<HTMLElement> | undefined> = viewChild<ElementRef<HTMLElement>>('message');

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
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * Emits whether a certificate is uploaded once one was, after which the E-Bilanz is loaded again, which can be
     * sent then.
     */
    readonly uploaded: OutputEmitterRef<EBilanzCertificateSettingsModel> = output<EBilanzCertificateSettingsModel>();

    /**
     * The texts of the certificate.
     */
    protected readonly labels: EBilanzCertificateLabels = inject(E_BILANZ_CONFIG).labels.certificate;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * Whether a certificate is uploaded and since when, or an empty string while that loads.
     */
    protected readonly status: Signal<string> = computed(() => {
        const settings: EBilanzCertificateSettingsModel | undefined = this.settings();
        if (settings == undefined) {
            return '';
        }
        return settings.certificateUploadedAt == undefined
            ? this.labels.noCertificate
            : this.labels.uploadedAt(
                BookkeepingDayUtilities.formatMoment(new Date(settings.certificateUploadedAt), this.config.dateFormat, this.locale)
            );
    });

    /**
     * The certificate the user chose.
     */
    protected readonly files: WritableSignal<InputFileValue[]> = signal([]);

    /**
     * Its PIN, which is only held until it is sent.
     */
    protected readonly pin: WritableSignal<string> = signal('');

    /**
     * Whether the certificate is being uploaded.
     */
    protected readonly uploading: WritableSignal<boolean> = signal(false);

    /**
     * What the view last said about an upload, or an empty string.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * Why the api refused the certificate, or undefined while it refused none.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Uploads the certificate with its PIN, which the form only submits with both.
     */
    protected async upload(): Promise<void> {
        const certificate: File | undefined = this.files().find(file => file instanceof File);
        if (certificate == undefined) {
            return;
        }
        this.uploading.set(true);
        this.announcement.set('');
        this.error.set(undefined);
        try {
            const settings: EBilanzCertificateSettingsModel = await this.eBilanzService.updateCertificate(certificate, this.pin());
            this.files.set([]);
            this.pin.set('');
            this.announcement.set(this.labels.uploaded);
            this.uploaded.emit(settings);
            // the form starts over empty, and the message says what happened.
            afterNextRender(() => this.message()?.nativeElement.focus(), { injector: this.injector });
        }
        catch (error) {
            // a refusal of the api is the answer, like for a PIN that is too short. Anything else is a mistake, which
            // goes on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.uploading.set(false);
        }
    }
}