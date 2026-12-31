import { inject } from '@angular/core';
import { E_BILANZ_CONFIG, EBilanzCertificateLabels } from '@service-soft/ngx-bookkeeping/api';
import { EntityFile, Property } from '@service-soft/ngx-entity/entity';

/**
 * The ELSTER certificate of the company and its PIN, as the form of ngx-e-bilanz-certificate asks for them: the one
 * uploaded, by its name and size, or another one with its PIN, which a new one needs. A PIN alone corrects the one of
 * the certificate uploaded. Only used by the E-Bilanz.
 */
export class EBilanzCertificateUpload {
    /**
     * The certificate, the .pfx file Mein ELSTER hands out. By its extension as well, as browsers name its type
     * differently or not at all.
     */
    @Property.file({
        displayName: () => getLabels().file,
        description: () => getLabels().fileHint,
        allowedFileTypes: ['.pfx', '.p12', 'application/x-pkcs12'],
        defaultWidths: [6, 6, 12]
    })
    certificate!: EntityFile;

    /**
     * The PIN of the certificate, 6 to 128 characters, required for a new certificate. It is no password of this app,
     * which a password manager would offer to save.
     */
    @Property.string({
        displayName: () => getLabels().pin,
        // the one uploaded keeps its PIN, unless the user corrects it
        required: upload => upload.certificate instanceof File,
        // the api never answers the PIN, so its field is empty: the dots say that the certificate uploaded has one
        placeholder: upload => upload.certificate == undefined || upload.certificate instanceof File ? '' : '••••••',
        description: () => getLabels().pinHint,
        password: true,
        confirmation: false,
        passwordStrength: false,
        autocomplete: 'off',
        minLength: 6,
        maxLength: 128,
        defaultWidths: [6, 6, 12]
    })
    pin!: string;
}

/**
 * Gets the texts of the certificate, as a text of the form runs in its injection context.
 * @returns The texts of the certificate.
 */
function getLabels(): EBilanzCertificateLabels {
    return inject(E_BILANZ_CONFIG).labels.certificate;
}