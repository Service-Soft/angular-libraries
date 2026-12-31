/**
 * The paths of the routes of the E-Bilanz below its baseUrl, `<baseUrl>/<path>`.
 */
export type EBilanzPaths = {
    /**
     * The E-Bilanz of a fiscal year, `<path>/<id>`, which the paths below a fiscal year follow. 'fiscal-years' by
     * default.
     */
    fiscalYears: string,
    /**
     * Below a fiscal year: the E-Bilanz as the books state it, with a POST, keeping nothing. 'preview' by default.
     */
    preview: string,
    /**
     * Below a fiscal year: prepares the E-Bilanz with a POST. 'preparation' by default.
     */
    preparation: string,
    /**
     * Below a fiscal year: the latest preparation as the file of an exporter. 'export' by default.
     */
    export: string,
    /**
     * Below a fiscal year: sends the latest preparation as a test with a POST. 'test-transmission' by default.
     */
    testTransmission: string,
    /**
     * Below a fiscal year: sends the latest preparation for real with a POST. 'transmission' by default.
     */
    transmission: string,
    /**
     * Below a fiscal year: confirms with a POST that each transmission whose result is not known didn't reach the tax
     * administration. 'transmission-not-received' by default.
     */
    transmissionNotReceived: string,
    /**
     * Below a fiscal year: records it as filed by hand with a POST of its protocol. 'manual-filing' by default.
     */
    manualFiling: string,
    /**
     * Below a fiscal year: records it as filed elsewhere with a POST, like with another program before the books were
     * kept here. 'filed-elsewhere' by default.
     */
    filedElsewhere: string,
    /**
     * Whether the certificate is uploaded. 'settings' by default.
     */
    settings: string,
    /**
     * Replaces the certificate and its PIN with a PUT. 'settings/certificate' by default.
     */
    certificate: string,
    /**
     * The accounts mapped to a position of their own, `<path>/<accountId>` with a PUT or a DELETE for one of them.
     * 'account-mappings' by default.
     */
    accountMappings: string
};