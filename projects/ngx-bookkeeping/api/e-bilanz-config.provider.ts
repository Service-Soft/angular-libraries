import { inject, InjectionToken, Provider } from '@angular/core';
import { EBilanzAccountingStandard, EBilanzFilingKind, EBilanzRevisionStatus, EBilanzTransmissionStatus } from 'zibri-contract';

import { EBilanzConfigChanges } from './e-bilanz-config-changes.model';
import { EBilanzConfig } from './e-bilanz-config.model';
import { EBilanzLabelsChanges } from './e-bilanz-labels-changes.model';
import { EBilanzLabels } from './e-bilanz-labels.model';
import { EBilanzService } from './e-bilanz.service';

/**
 * The texts of the E-Bilanz when nothing changes them, as $localize, which an app translates like its own.
 * @returns The default labels.
 */
function getDefaultEBilanzLabels(): EBilanzLabels {
    return {
        common: {
            eBilanz: fiscalYear => $localize`:@@ngx-bookkeeping.api.eBilanz.common.eBilanz:E-Bilanz ${fiscalYear}:fiscalYear:`,
            loadingFailed: $localize`:@@ngx-bookkeeping.api.eBilanz.common.loadingFailed:The E-Bilanz couldn't be loaded.`,
            notPrepared: $localize`:@@ngx-bookkeeping.api.eBilanz.common.notPrepared:Not prepared`,
            prepared: $localize`:@@ngx-bookkeeping.api.eBilanz.common.prepared:Prepared`,
            outdated: $localize`:@@ngx-bookkeeping.api.eBilanz.common.outdated:Prepared before the books changed`,
            filed: $localize`:@@ngx-bookkeeping.api.eBilanz.common.filed:Filed`,
            correcting: $localize`:@@ngx-bookkeeping.api.eBilanz.common.correcting:Filed, being corrected`,
            deadline: $localize`:@@ngx-bookkeeping.api.eBilanz.common.deadline:To be filed by`,
            accountingStandards: {
                [EBilanzAccountingStandard.UNIFIED]: $localize`:@@ngx-bookkeeping.api.eBilanz.common.accountingStandards.unified:The commercial balance sheet, which is the tax balance sheet as well (Einheitsbilanz)`,
                [EBilanzAccountingStandard.TAX]: $localize`:@@ngx-bookkeeping.api.eBilanz.common.accountingStandards.tax:A tax balance sheet of its own (Steuerbilanz)`,
                [EBilanzAccountingStandard.COMMERCIAL]: $localize`:@@ngx-bookkeeping.api.eBilanz.common.accountingStandards.commercial:The commercial balance sheet with its reconciliation to the tax balance sheet (Handelsbilanz mit Überleitungsrechnung)`
            },
            steps: $localize`:@@ngx-bookkeeping.api.eBilanz.common.steps:Steps of filing the E-Bilanz`,
            detailsStep: $localize`:@@ngx-bookkeeping.api.eBilanz.common.detailsStep:Details`,
            reviewStep: $localize`:@@ngx-bookkeeping.api.eBilanz.common.reviewStep:Review`,
            fileStep: $localize`:@@ngx-bookkeeping.api.eBilanz.common.fileStep:Send or file by hand`,
            showRecords: $localize`:@@ngx-bookkeeping.api.eBilanz.common.showRecords:Show the records`,
            detailsMissing: $localize`:@@ngx-bookkeeping.api.eBilanz.common.detailsMissing:Choose the balance sheet in the details first, and for a correction what it corrects.`,
            notPreparedReason: $localize`:@@ngx-bookkeeping.api.eBilanz.common.notPreparedReason:The E-Bilanz isn't prepared yet. Someone who may prepare it needs to send it as a test or download it first.`,
            outdatedReason: $localize`:@@ngx-bookkeeping.api.eBilanz.common.outdatedReason:The books or the details changed since the E-Bilanz was prepared. Sending it as a test or downloading it prepares it again.`,
            correctionReason: $localize`:@@ngx-bookkeeping.api.eBilanz.common.correctionReason:The books, or what the E-Bilanz states beside them, changed since it was filed. Correct it: choose what the correction corrects in the details, review it, send it as a test, and file it again.`,
            correctionHint: $localize`:@@ngx-bookkeeping.api.eBilanz.common.correctionHint:To correct it, reopen the fiscal year, post the corrections and close it again. The E-Bilanz then asks for a correction here.`,
            transmittedSummary: (moment, ticket) => {
                return $localize`:@@ngx-bookkeeping.api.eBilanz.common.transmittedSummary:The E-Bilanz was sent to the tax administration on ${moment}:moment: and accepted, with the ticket ${ticket}:ticket:.`;
            },
            manuallyFiledSummary: moment => {
                return $localize`:@@ngx-bookkeeping.api.eBilanz.common.manuallyFiledSummary:The E-Bilanz was marked as filed by hand on ${moment}:moment:. Its transmission protocol is in the records.`;
            },
            manuallyFiledOnSummary: day => {
                return $localize`:@@ngx-bookkeeping.api.eBilanz.common.manuallyFiledOnSummary:The E-Bilanz was filed by hand on ${day}:day:. Its transmission protocol is in the records.`;
            },
            noPermission: $localize`:@@ngx-bookkeeping.api.eBilanz.common.noPermission:You may read the E-Bilanz, but not send it, download it or mark it as filed.`,
            file: $localize`:@@ngx-bookkeeping.api.eBilanz.common.file:File`,
            show: $localize`:@@ngx-bookkeeping.api.eBilanz.common.show:Show E-Bilanz`
        },
        preparation: {
            preparationText: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.preparationText:Choose the balance sheet and enter the figures the books don't hold. The review shows the E-Bilanz with them, and what it still needs. They stay editable until the E-Bilanz is filed.`,
            accountingStandard: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.accountingStandard:Balance sheet`,
            accountingStandardHint: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.accountingStandardHint:Which balance sheet the E-Bilanz states. Both are legitimate, so choose the one your books are kept for.`,
            accountingStandardProposedFrom: fiscalYear => $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.accountingStandardProposedFrom:Proposed as filed for ${fiscalYear}:fiscalYear:.`,
            accountingStandardProposedDefault: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.accountingStandardProposedDefault:Proposed, as the books hold no tax adjustments: their balance sheet is the commercial one, which the Einheitsbilanz states as the tax one as well.`,
            accountingStandardCommercialHint: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.accountingStandardCommercialHint:The tax balance sheet states the books otherwise, like the pension provisions, so the E-Bilanz states the commercial balance sheet with its reconciliation to the tax balance sheet, the only one the tax administration takes for them.`,
            revisionStatus: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatus:What the correction corrects`,
            revisionStatusHint: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatusHint:The E-Bilanz of this fiscal year is filed, so this one corrects it. Tell the tax administration what changed.`,
            revisionStatuses: {
                [EBilanzRevisionStatus.CORRECTED]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatuses.corrected:Errors corrected`,
                [EBilanzRevisionStatus.CHANGED]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatuses.changed:A choice changed`,
                [EBilanzRevisionStatus.CORRECTED_AND_CHANGED]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatuses.correctedAndChanged:Both`,
                [EBilanzRevisionStatus.MORE_DETAIL]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatuses.moreDetail:Only more detail`,
                [EBilanzRevisionStatus.OTHER_CORRECTION]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatuses.otherCorrection:Another correction`
            },
            revisionStatusDescriptions: {
                [EBilanzRevisionStatus.CORRECTED]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatusDescriptions.corrected:The balance sheet or the income statement had an error, which is fixed now (berichtigt, § 4 (2) sentence 1 EStG).`,
                [EBilanzRevisionStatus.CHANGED]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatusDescriptions.changed:Nothing was wrong, but a choice the law allows is made differently now, like how an asset is valued (geändert, § 4 (2) sentence 2 EStG).`,
                [EBilanzRevisionStatus.CORRECTED_AND_CHANGED]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatusDescriptions.correctedAndChanged:An error is fixed, and a choice is made differently as well (berichtigt und geändert).`,
                [EBilanzRevisionStatus.MORE_DETAIL]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatusDescriptions.moreDetail:The same figures as filed, only with more detail, like the accounts of each position.`,
                [EBilanzRevisionStatus.OTHER_CORRECTION]: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.revisionStatusDescriptions.otherCorrection:Only something outside the balance sheet and the income statement changed, like the details of the company (sonstige Korrektur).`
            },
            fixedAssetFigures: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.fixedAssetFigures:Figures of the statement of changes in fixed assets`,
            fixedAssetFiguresText: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.fixedAssetFiguresText:The books don't hold these figures of the positions of the fixed assets. Enter the ones that apply: the review names those the E-Bilanz needs.`,
            figuresOf: position => $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.figuresOf:Figures of ${position}:position:`,
            previewHasFindings: $localize`:@@ngx-bookkeeping.api.eBilanz.preparation.previewHasFindings:It can be filed once the review names nothing it needs.`
        },
        review: {
            findings: $localize`:@@ngx-bookkeeping.api.eBilanz.review.findings:What the E-Bilanz needs`,
            findingsText: $localize`:@@ngx-bookkeeping.api.eBilanz.review.findingsText:Each of these needs to change before the E-Bilanz can be filed.`,
            wholeFinding: $localize`:@@ngx-bookkeeping.api.eBilanz.review.wholeFinding:The whole E-Bilanz`,
            toJournal: $localize`:@@ngx-bookkeeping.api.eBilanz.review.toJournal:Open the journal`,
            taxonomyVersion: $localize`:@@ngx-bookkeeping.api.eBilanz.review.taxonomyVersion:Version of the taxonomy`,
            accountingStandard: $localize`:@@ngx-bookkeeping.api.eBilanz.review.accountingStandard:Balance sheet`,
            company: $localize`:@@ngx-bookkeeping.api.eBilanz.review.company:Company`,
            taxNumber: $localize`:@@ngx-bookkeeping.api.eBilanz.review.taxNumber:Tax number`,
            previewNote: $localize`:@@ngx-bookkeeping.api.eBilanz.review.previewNote:A preview, as the books state it now with the details. It is prepared when it is sent as a test or downloaded.`,
            previewPending: $localize`:@@ngx-bookkeeping.api.eBilanz.review.previewPending:The preview is being updated with the details.`,
            preparationNote: moment => $localize`:@@ngx-bookkeeping.api.eBilanz.review.preparationNote:As prepared on ${moment}:moment:.`,
            noContent: $localize`:@@ngx-bookkeeping.api.eBilanz.review.noContent:Nothing to show yet. Choose the balance sheet in the details, and the review shows the E-Bilanz.`,
            statements: {
                balanceSheet: $localize`:@@ngx-bookkeeping.api.eBilanz.review.statements.balanceSheet:Balance sheet`,
                incomeStatement: $localize`:@@ngx-bookkeeping.api.eBilanz.review.statements.incomeStatement:Income statement`,
                microIncomeStatement: $localize`:@@ngx-bookkeeping.api.eBilanz.review.statements.microIncomeStatement:Income statement of a micro corporation`,
                appropriationOfProfits: $localize`:@@ngx-bookkeeping.api.eBilanz.review.statements.appropriationOfProfits:Appropriation of profits`
            },
            position: $localize`:@@ngx-bookkeeping.api.eBilanz.review.position:Position`,
            amount: $localize`:@@ngx-bookkeeping.api.eBilanz.review.amount:Amount`,
            nil: $localize`:@@ngx-bookkeeping.api.eBilanz.review.nil:NIL`,
            nilText: $localize`:@@ngx-bookkeeping.api.eBilanz.review.nilText:– marks a position the tax administration asks for that the books don't state (NIL), which is correct and isn't 0. A position in red needs something before the E-Bilanz can be filed.`,
            needsChange: $localize`:@@ngx-bookkeeping.api.eBilanz.review.needsChange:Needs a change`,
            fixedAssets: $localize`:@@ngx-bookkeeping.api.eBilanz.review.fixedAssets:Statement of changes in fixed assets`,
            noFixedAssets: $localize`:@@ngx-bookkeeping.api.eBilanz.review.noFixedAssets:The E-Bilanz states no fixed assets.`,
            fixedAssetsRegisterText: $localize`:@@ngx-bookkeeping.api.eBilanz.review.fixedAssetsRegisterText:An asset the books hold nothing of in the year, such as one depreciated in full before it and still held, is stated only once it is in the register of the fixed assets.`,
            toFixedAssets: $localize`:@@ngx-bookkeeping.api.eBilanz.review.toFixedAssets:Open the fixed assets`,
            fixedAssetValuesText: $localize`:@@ngx-bookkeeping.api.eBilanz.review.fixedAssetValuesText:The E-Bilanz states each row with the values of the commercial balance sheet, what the Überleitungsrechnung changes of them, and the values of the tax balance sheet they add up to.`,
            commercialValues: $localize`:@@ngx-bookkeeping.api.eBilanz.review.commercialValues:Commercial balance sheet values`,
            reconciliationValues: $localize`:@@ngx-bookkeeping.api.eBilanz.review.reconciliationValues:Reconciliation values`,
            taxValues: $localize`:@@ngx-bookkeeping.api.eBilanz.review.taxValues:Tax balance sheet values`
        },
        filing: {
            testText: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.testText:A test goes to the tax administration like the real transmission, which checks it and keeps nothing. It prepares the E-Bilanz as the details hold it and archives that preparation. Once the details or the books change, it needs a new test.`,
            testTransmission: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.testTransmission:Send as a test`,
            transmissionText: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmissionText:This sends the archived preparation whose test was accepted. It is final.`,
            testStep: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.testStep:Test it`,
            transmissionStep: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmissionStep:Send it for real`,
            testOutdated: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.testOutdated:Needs a new test: the details or the books changed since the last one`,
            testRefusedOn: moment => $localize`:@@ngx-bookkeeping.api.eBilanz.filing.testRefusedOn:Refused on ${moment}:moment:`,
            filingText: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filingText:Send the E-Bilanz from here, or download it, file it with another program and mark it as filed.`,
            sendHeading: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.sendHeading:Send it from here`,
            manualHeading: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.manualHeading:File it by hand`,
            exportAs: (name, extension) => $localize`:@@ngx-bookkeeping.api.eBilanz.filing.exportAs:Download ${name}:name: (.${extension}:extension:)`,
            download: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.download:Download the E-Bilanz`,
            noExporters: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.noExporters:It can't be downloaded: this app can't write the E-Bilanz as a file. To download it, ask your administrator to set up the download.`,
            transmission: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmission:Send to the tax administration`,
            manualFiling: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.manualFiling:Mark as filed by hand`,
            noTransmitter: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.noTransmitter:Sending isn't set up in this app. Download the file, file it with another program and mark it as filed here. To send from here, ask your administrator to set up sending.`,
            filedReason: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filedReason:The E-Bilanz is filed as it was prepared.`,
            testAccepted: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.testAccepted:The test was accepted. The E-Bilanz can be sent for real now.`,
            testRefused: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.testRefused:The test was refused. The tax administration answered:`,
            transmitted: ticket => $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmitted:The E-Bilanz was sent and accepted, with the ticket ${ticket}:ticket:.`,
            transmissionRefused: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmissionRefused:The transmission was refused. The tax administration answered:`,
            failedNotSent: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.failedNotSent:Sending failed, and nothing reached the tax administration, so it can be sent again. What failed:`,
            sendingStarted: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.sendingStarted:Sending to ELSTER started.`,
            sendingTitle: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.sendingTitle:Sending to ELSTER…`,
            sendingText: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.sendingText:This can take several minutes. You can leave this page; the result is recorded.`,
            runningReason: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.runningReason:It is being sent to ELSTER right now. Wait for the result, which shows above.`,
            unsettledTitle: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.unsettledTitle:The result isn't known`,
            unsettledText: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.unsettledText:It may have been sent. Check in ELSTER whether it arrived before you do anything else.`,
            unsettledTest: moment => $localize`:@@ngx-bookkeeping.api.eBilanz.filing.unsettledTest:The test started on ${moment}:moment: may have reached ELSTER.`,
            unsettledTransmission: moment => $localize`:@@ngx-bookkeeping.api.eBilanz.filing.unsettledTransmission:The transmission started on ${moment}:moment: may have reached ELSTER.`,
            unsettledActionsText: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.unsettledActionsText:If it arrived, mark it as filed by hand with the transmission protocol of ELSTER. If it didn't arrive, say so here, and it can be sent again.`,
            unsettledReason: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.unsettledReason:It may have been sent already. Check in ELSTER whether it arrived, then mark it as filed by hand or say that ELSTER didn't receive it.`,
            notReceived: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.notReceived:ELSTER did not receive it`,
            notReceivedTitle: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.notReceivedTitle:ELSTER did not receive it?`,
            notReceivedText: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.notReceivedText:Only confirm this once you checked in ELSTER that it did not arrive. Each transmission whose result isn't known is then recorded as not received, and the E-Bilanz can be sent again.`,
            notReceivedConsequence: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.notReceivedConsequence:If it did arrive, sending it again files it twice. You may be asked for your second factor.`,
            confirmNotReceived: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.confirmNotReceived:It did not arrive`,
            notReceivedRecorded: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.notReceivedRecorded:Recorded that ELSTER did not receive it. It can be sent again.`,
            manuallyFiled: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.manuallyFiled:The E-Bilanz was marked as filed by hand.`,
            filedElsewhereHeading: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filedElsewhereHeading:Filed with another program?`,
            filedElsewhereText: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filedElsewhereText:Like a fiscal year before the books were kept here, whose E-Bilanz a tax advisor or another program filed. It is then recorded as filed, without being prepared here.`,
            filedElsewhere: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filedElsewhere:Mark as filed elsewhere`,
            filedElsewhereTitle: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filedElsewhereTitle:Mark the E-Bilanz as filed elsewhere?`,
            filedElsewhereConsequence: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filedElsewhereConsequence:It counts as filed, and nothing is sent from here. An E-Bilanz prepared here afterwards corrects it.`,
            filedElsewhereRecorded: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filedElsewhereRecorded:The E-Bilanz was marked as filed elsewhere.`,
            withoutTaxonomy: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.withoutTaxonomy:No version of the taxonomy of the E-Bilanz covers this fiscal year, so its E-Bilanz can't be prepared here. File it with another program, then mark it as filed elsewhere.`,
            transmissionTitle: fiscalYear => $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmissionTitle:Send the E-Bilanz ${fiscalYear}:fiscalYear: to the tax administration?`,
            transmissionContent: (company, taxNumber, period, preparedAt) => {
                return $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmissionContent:This sends the E-Bilanz of ${company}:company:, tax number ${taxNumber}:taxNumber:, for the fiscal year ${period}:period:, as it was prepared on ${preparedAt}:preparedAt:.`;
            },
            transmissionStatement: (positions, taxonomyVersion, accountingStandard) => {
                return $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmissionStatement:It states ${positions}:positions: positions in the version ${taxonomyVersion}:taxonomyVersion: of the taxonomy, with the accounts of each position and the statement of changes in fixed assets. Its balance sheet: ${accountingStandard}:accountingStandard:.`;
            },
            transmissionTest: (moment, ticket) => $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmissionTest:Its test was accepted on ${moment}:moment:, with the ticket ${ticket}:ticket:.`,
            transmissionFinal: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.transmissionFinal:This is final: the tax administration keeps what it receives, and it can't be taken back. You may be asked for your second factor before it is sent.`,
            confirmTransmission: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.confirmTransmission:Send for real`,
            manualFilingTitle: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.manualFilingTitle:Mark the E-Bilanz as filed by hand?`,
            manualFilingText: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.manualFilingText:Upload the transmission protocol of the program you filed it with. It is archived with the record, and the E-Bilanz as it was prepared counts as filed.`,
            protocol: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.protocol:Transmission protocol`,
            protocolHint: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.protocolHint:Like the pdf the program wrote`,
            filedOn: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filedOn:Filed on`,
            filedOnHint: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.filedOnHint:The day ELSTER received it, as the protocol says`,
            confirmManualFiling: $localize`:@@ngx-bookkeeping.api.eBilanz.filing.confirmManualFiling:Mark as filed`
        },
        records: {
            records: $localize`:@@ngx-bookkeeping.api.eBilanz.records.records:Records`,
            noRecords: $localize`:@@ngx-bookkeeping.api.eBilanz.records.noRecords:Nothing was prepared or filed yet.`,
            kinds: {
                [EBilanzFilingKind.PREPARED]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.kinds.prepared:Prepared`,
                [EBilanzFilingKind.TEST_TRANSMISSION]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.kinds.testTransmission:Test transmission`,
                [EBilanzFilingKind.TRANSMISSION]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.kinds.transmission:Transmission`,
                [EBilanzFilingKind.MANUAL_FILING]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.kinds.manualFiling:Filed by hand`,
                [EBilanzFilingKind.FILED_ELSEWHERE]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.kinds.filedElsewhere:Filed elsewhere`
            },
            kind: $localize`:@@ngx-bookkeeping.api.eBilanz.records.kind:Record`,
            recordedAt: $localize`:@@ngx-bookkeeping.api.eBilanz.records.recordedAt:Recorded`,
            ticket: $localize`:@@ngx-bookkeeping.api.eBilanz.records.ticket:Ticket`,
            result: $localize`:@@ngx-bookkeeping.api.eBilanz.records.result:Result`,
            statuses: {
                [EBilanzTransmissionStatus.TRANSMITTING]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.statuses.transmitting:Started`,
                [EBilanzTransmissionStatus.ACCEPTED]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.statuses.accepted:Accepted`,
                [EBilanzTransmissionStatus.REFUSED]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.statuses.refused:Refused`,
                [EBilanzTransmissionStatus.FAILED]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.statuses.failed:Failed`,
                [EBilanzTransmissionStatus.UNKNOWN]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.statuses.unknown:Result not known`,
                [EBilanzTransmissionStatus.NOT_RECEIVED]: $localize`:@@ngx-bookkeeping.api.eBilanz.records.statuses.notReceived:Not received, as confirmed`
            },
            corrects: (record, moment, revisionStatus) => {
                return $localize`:@@ngx-bookkeeping.api.eBilanz.records.corrects:Corrects the record "${record}:record:" of ${moment}:moment:: ${revisionStatus}:revisionStatus:`;
            },
            messages: $localize`:@@ngx-bookkeeping.api.eBilanz.records.messages:Messages`,
            protocol: $localize`:@@ngx-bookkeeping.api.eBilanz.records.protocol:Protocol`,
            downloadProtocol: name => $localize`:@@ngx-bookkeeping.api.eBilanz.records.downloadProtocol:Download ${name}:name:`
        },
        accountMappings: {
            accountMappings: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.accountMappings:Account mappings`,
            accountMappingsText: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.accountMappingsText:An account reports as the position of the taxonomy its statement position stands for, or as a position of its own it is mapped to here. A mapping counts for every fiscal year not prepared yet.`,
            unmappedAccounts: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.unmappedAccounts:Accounts that need a position`,
            mappedAccounts: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.mappedAccounts:Accounts mapped to a position of their own`,
            noMappings: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.noMappings:No account is mapped to a position of its own.`,
            mapAccountTitle: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.mapAccountTitle:Map an account`,
            position: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.position:Position`,
            positionHint: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.positionHint:The element name of the position in the taxonomy, like bs.ass.currAss.cashEquiv.bank`,
            creditPosition: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.creditPosition:Position of a credit balance`,
            creditPositionHint: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.creditPositionHint:The position while its balance is a credit, the one above when empty`,
            map: $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.map:Map`,
            mapOf: account => $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.mapOf:Map ${account}:account:`,
            editOf: account => $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.editOf:Edit the mapping of ${account}:account:`,
            deleteTitle: account => $localize`:@@ngx-bookkeeping.api.eBilanz.accountMappings.deleteTitle:Delete the mapping of ${account}:account:?`
        },
        certificate: {
            certificate: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.certificate:ELSTER certificate`,
            certificateText: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.certificateText:The transmitter signs the E-Bilanz with the certificate of the company. Whoever has it and its PIN signs for the company, so upload a certificate of its own for the app, and a new one after each renewal in Mein ELSTER.`,
            loadingFailed: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.loadingFailed:Whether a certificate is uploaded couldn't be loaded.`,
            noCertificate: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.noCertificate:No certificate is uploaded.`,
            isUploaded: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.isUploaded:A certificate is uploaded.`,
            uploadedByManager: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.uploadedByManager:Someone who may manage the E-Bilanz uploads it.`,
            file: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.file:Certificate`,
            fileHint: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.fileHint:The .pfx file of Mein ELSTER`,
            pin: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.pin:PIN`,
            pinHint: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.pinHint:It is stored encrypted and never shown again.`,
            upload: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.upload:Upload the certificate`,
            savePin: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.savePin:Save the PIN`,
            replaceTitle: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.replaceTitle:Replace the certificate?`,
            replaceText: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.replaceText:The certificate uploaded and its PIN are replaced, and every E-Bilanz is signed with the new one. The old one can't be restored, only uploaded again.`,
            replace: $localize`:@@ngx-bookkeeping.api.eBilanz.certificate.replace:Replace`
        }
    };
}

/**
 * The values of the E-Bilanz when nothing changes them. Its texts are $localize, which an app translates like its own,
 * and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultEBilanzConfig(): EBilanzConfig {
    return {
        baseUrl: undefined,
        paths: {
            fiscalYears: 'fiscal-years',
            preview: 'preview',
            preparation: 'preparation',
            export: 'export',
            testTransmission: 'test-transmission',
            transmission: 'transmission',
            transmissionNotReceived: 'transmission-not-received',
            manualFiling: 'manual-filing',
            filedElsewhere: 'filed-elsewhere',
            settings: 'settings',
            certificate: 'settings/certificate',
            accountMappings: 'account-mappings'
        },
        canPrepare: false,
        canTransmit: false,
        canManage: false,
        apiRecordsFiledElsewhere: false,
        journalLink: undefined,
        fixedAssetsLink: undefined,
        labels: getDefaultEBilanzLabels()
    };
}

/**
 * Merges the labels to change into the ones of the parent, part by part.
 * @param parent - The labels of the parent injector.
 * @param changes - The labels to change.
 * @returns The merged labels.
 */
function mergeLabels(parent: EBilanzLabels, changes: EBilanzLabelsChanges | undefined): EBilanzLabels {
    return {
        common: { ...parent.common, ...changes?.common },
        preparation: { ...parent.preparation, ...changes?.preparation },
        review: { ...parent.review, ...changes?.review },
        filing: { ...parent.filing, ...changes?.filing },
        records: { ...parent.records, ...changes?.records },
        accountMappings: { ...parent.accountMappings, ...changes?.accountMappings },
        certificate: { ...parent.certificate, ...changes?.certificate }
    };
}

/**
 * Where the E-Bilanz is, and the values its view uses, below this injector. Change them with provideEBilanzConfig.
 */
export const E_BILANZ_CONFIG: InjectionToken<EBilanzConfig> = new InjectionToken<EBilanzConfig>(
    'E_BILANZ_CONFIG',
    { providedIn: 'root', factory: () => getDefaultEBilanzConfig() }
);

/**
 * Sets where the E-Bilanz is, `{ baseUrl }`, and changes the values its view uses, like what the user may do or the
 * labels to translate it. Provide it in the application config for the whole app, or in a component or route for only
 * that part of it. Values you leave out are taken from the parent injector, including single paths and labels. It
 * provides the EBilanzService there as well, which reads it.
 * @param config - The values to change.
 * @returns The providers of E_BILANZ_CONFIG and of the EBilanzService.
 */
export function provideEBilanzConfig(config: EBilanzConfigChanges): Provider[] {
    return [
        {
            provide: E_BILANZ_CONFIG,
            useFactory: (): EBilanzConfig => {
                const parent: EBilanzConfig = inject(E_BILANZ_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultEBilanzConfig();
                return {
                    ...parent,
                    ...config,
                    baseUrl: config.baseUrl ?? parent.baseUrl,
                    paths: { ...parent.paths, ...config.paths },
                    labels: mergeLabels(parent.labels, config.labels)
                };
            }
        },
        // the EBilanzService of the root would only know the config of the root.
        EBilanzService
    ];
}