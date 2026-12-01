/**
 * The texts of the ELSTER certificate the E-Bilanz is sent with.
 */
export type EBilanzCertificateLabels = {
    /**
     * The tab and the heading of the certificate.
     */
    certificate: string,
    /**
     * The text of the certificate.
     */
    certificateText: string,
    /**
     * What the view says when it couldn't load whether a certificate is uploaded.
     */
    loadingFailed: string,
    /**
     * Since when the certificate is uploaded.
     */
    uploadedAt: (moment: string) => string,
    /**
     * What the view says while no certificate is uploaded.
     */
    noCertificate: string,
    /**
     * The input of the certificate file.
     */
    file: string,
    /**
     * The hint below that input.
     */
    fileHint: string,
    /**
     * The input of its PIN.
     */
    pin: string,
    /**
     * The hint below that input.
     */
    pinHint: string,
    /**
     * The button that uploads the certificate.
     */
    upload: string,
    /**
     * What the view says once the certificate was uploaded.
     */
    uploaded: string
};
