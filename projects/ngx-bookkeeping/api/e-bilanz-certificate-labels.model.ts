/**
 * The texts of the ELSTER certificate the E-Bilanz is sent with.
 */
export type EBilanzCertificateLabels = {
    /**
     * The name of the step of the certificate.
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
     * What a user who may not manage the certificate reads while none is uploaded.
     */
    noCertificate: string,
    /**
     * What the view says to a user who may not manage the certificate while one is uploaded.
     */
    isUploaded: string,
    /**
     * Who uploads the certificate, after noCertificate to a user who may not manage it.
     */
    uploadedByManager: string,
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
     * The button that uploads the chosen certificate with its PIN.
     */
    upload: string,
    /**
     * The button that saves only a new PIN of the certificate uploaded, like to correct a mistyped one.
     */
    savePin: string,
    /**
     * The heading of the question before another certificate replaces the one uploaded.
     */
    replaceTitle: string,
    /**
     * Says what replacing the certificate does.
     */
    replaceText: string,
    /**
     * The button of that question that replaces it.
     */
    replace: string
};