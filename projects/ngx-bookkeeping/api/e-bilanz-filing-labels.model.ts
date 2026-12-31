/**
 * The texts of the step that sends the E-Bilanz as a test and for real, or files it by hand, with its dialogs.
 */
export type EBilanzFilingLabels = {
    /**
     * The text of the step that sends it as a test: what a test is, and that a change needs a new one.
     */
    testText: string,
    /**
     * The button that sends the E-Bilanz as a test.
     */
    testTransmission: string,
    /**
     * The text of the step that sends it for real: what it sends, and that it is final.
     */
    transmissionText: string,
    /**
     * The name of the step of sending it as a test, after the certificate.
     */
    testStep: string,
    /**
     * The name of the last step of sending: sending it for real.
     */
    transmissionStep: string,
    /**
     * The status of the test once the details or the books changed since the latest test, which needs a new one.
     */
    testOutdated: string,
    /**
     * The status of the test once the latest test of the content was refused, with when.
     */
    testRefusedOn: (moment: string) => string,
    /**
     * The text of the step.
     */
    filingText: string,
    /**
     * The heading of sending it from the app.
     */
    sendHeading: string,
    /**
     * The heading of filing it by hand: downloading it and marking it as filed.
     */
    manualHeading: string,
    /**
     * The button that downloads the E-Bilanz with an exporter, with its name and the extension of its file.
     */
    exportAs: (name: string, extension: string) => string,
    /**
     * The disabled button that would download the E-Bilanz while the app can't write it as a file.
     */
    download: string,
    /**
     * Why it can't be downloaded: the app can't write it as a file, and who enables it.
     */
    noExporters: string,
    /**
     * The button that sends the E-Bilanz for real.
     */
    transmission: string,
    /**
     * The button that records the E-Bilanz as filed by hand.
     */
    manualFiling: string,
    /**
     * The warning in place of sending while the api has no transmitter: what to do instead, and who enables sending.
     */
    noTransmitter: string,
    /**
     * Why sending and recording is disabled once the E-Bilanz is filed.
     */
    filedReason: string,
    /**
     * What the view says once a test was accepted.
     */
    testAccepted: string,
    /**
     * What the view says once a test was refused, above the messages of the tax administration.
     */
    testRefused: string,
    /**
     * What the view says once the E-Bilanz was sent and accepted, with the ticket of the transmission.
     */
    transmitted: (ticket: string) => string,
    /**
     * What the view says once a transmission was refused, above the messages of the tax administration.
     */
    transmissionRefused: string,
    /**
     * What the view says once a transmission failed and the api knows it sent nothing, above what failed.
     */
    failedNotSent: string,
    /**
     * What the view says once the api started a transmission, which runs in the background.
     */
    sendingStarted: string,
    /**
     * The heading of what the view shows while a transmission runs.
     */
    sendingTitle: string,
    /**
     * What the view says while a transmission runs.
     */
    sendingText: string,
    /**
     * Why sending and marking it as filed by hand are disabled while a transmission runs.
     */
    runningReason: string,
    /**
     * The heading of the warning about a transmission whose result is not known.
     */
    unsettledTitle: string,
    /**
     * The warning about a transmission whose result is not known: check ELSTER first.
     */
    unsettledText: string,
    /**
     * Which test the warning is about, with when it started.
     */
    unsettledTest: (moment: string) => string,
    /**
     * Which transmission for real the warning is about, with when it started.
     */
    unsettledTransmission: (moment: string) => string,
    /**
     * What the user does once they checked ELSTER.
     */
    unsettledActionsText: string,
    /**
     * Why sending of the same kind is disabled while a transmission of it has a result that is not known.
     */
    unsettledReason: string,
    /**
     * The button that confirms that ELSTER didn't receive it.
     */
    notReceived: string,
    /**
     * The question before confirming that ELSTER didn't receive it.
     */
    notReceivedTitle: string,
    /**
     * What confirming it does.
     */
    notReceivedText: string,
    /**
     * What confirming it risks.
     */
    notReceivedConsequence: string,
    /**
     * The button of that question that confirms it.
     */
    confirmNotReceived: string,
    /**
     * What the view says once it was recorded that ELSTER didn't receive it.
     */
    notReceivedRecorded: string,
    /**
     * What the view says once the E-Bilanz was recorded as filed by hand.
     */
    manuallyFiled: string,
    /**
     * The heading above recording the E-Bilanz as filed elsewhere, in the first step.
     */
    filedElsewhereHeading: string,
    /**
     * What recording it as filed elsewhere is for.
     */
    filedElsewhereText: string,
    /**
     * The button that records it as filed elsewhere.
     */
    filedElsewhere: string,
    /**
     * The question before it is recorded as filed elsewhere.
     */
    filedElsewhereTitle: string,
    /**
     * What recording it as filed elsewhere does.
     */
    filedElsewhereConsequence: string,
    /**
     * What the view says once the E-Bilanz was recorded as filed elsewhere.
     */
    filedElsewhereRecorded: string,
    /**
     * What the view says about a fiscal year no version of the taxonomy covers, whose E-Bilanz isn't prepared here.
     */
    withoutTaxonomy: string,
    /**
     * The question before sending the E-Bilanz for real, with what the fiscal year is called.
     */
    transmissionTitle: (fiscalYear: string) => string,
    /**
     * What is sent: the company, its tax number, the fiscal year with its days and when it was prepared.
     */
    transmissionContent: (company: string, taxNumber: string, period: string, preparedAt: string) => string,
    /**
     * What it states: how many positions, in which version of the taxonomy, and which balance sheet.
     */
    transmissionStatement: (positions: number, taxonomyVersion: string, accountingStandard: string) => string,
    /**
     * When the test of the same content was accepted, with the ticket of the test.
     */
    transmissionTest: (moment: string, ticket: string) => string,
    /**
     * That sending is final.
     */
    transmissionFinal: string,
    /**
     * The button that confirms sending for real.
     */
    confirmTransmission: string,
    /**
     * The heading of the dialog that records the E-Bilanz as filed by hand.
     */
    manualFilingTitle: string,
    /**
     * The text of that dialog.
     */
    manualFilingText: string,
    /**
     * The input of the transmission protocol.
     */
    protocol: string,
    /**
     * The hint below that input.
     */
    protocolHint: string,
    /**
     * The input of the day it was filed, which counts as the day the E-Bilanz was filed.
     */
    filedOn: string,
    /**
     * The hint below that input.
     */
    filedOnHint: string,
    /**
     * The button that confirms the filing by hand.
     */
    confirmManualFiling: string
};