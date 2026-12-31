/* eslint-disable unicorn/no-null -- the api answers null for every value a record doesn't have, which the fake mirrors */
import { HttpBackend, HttpErrorResponse, HttpHeaders, HttpRequest, HttpResponse } from '@angular/common/http';
import { Provider } from '@angular/core';
import { of, throwError } from 'rxjs';
import { FakeAnswer } from 'testing/http';
import { BookkeepingObligationAction,
    BookkeepingObligationKindModel,
    BookkeepingObligationFillInModel,
    BookkeepingObligationModel,
    EBilanzAccountingStandard,
    EBilanzAccountingStandardProposalModel,
    EBilanzAccountMappingModel,
    EBilanzCertificateSettingsModel,
    EBilanzExporterModel,
    EBilanzFilingKind,
    EBilanzFilingModel,
    EBilanzFixedAssetInputModel,
    EBilanzObligationAction,
    EBilanzPreparationInputModel,
    EBilanzPreviewModel,
    EBilanzRevisionStatus,
    EBilanzStateModel,
    EBilanzTransmissionModel,
    EBilanzTransmissionStatus,
    ErrorResponseBody,
    FileReference,
    FiscalYearModel,
    FiscalYearReopeningResultModel,
    ValidationProblem } from 'zibri-contract';

import { ACCOUNT_IDS,
    ACCOUNTS,
    BALANCE_SHEET_2026,
    BOOKKEEPING_BASE_URL,
    FISCAL_YEAR_IDS,
    FISCAL_YEARS,
    INCOME_STATEMENT_2026,
    POSTING_RULE_SET_2026,
    SETTINGS,
    STATEMENT_FORMS_2026,
    TENANT_ID,
    toJson } from './bookkeeping.fixtures';
import { BALANCE_SHEET_EMPTY_FINDING, DEADLINE_2025, DEPRECIATION_COLUMN, E_BILANZ_BASE_URL, FIXED_ASSET_TAX_VALUE_FINDING, OFFICE_EQUIPMENT_POSITION, resolveEBilanzContent, resolveEBilanzFindings, TRANSIT_POSITION, TRIAL_BALANCE_2025, XBRL_EXPORTER } from './e-bilanz.fixtures';
import { FakeEBilanzBackendOptions } from './fake-e-bilanz-backend-options.model';

/**
 * What the fake answers: an answer of HttpTestingUtilities, with the headers of a file.
 */
type FakeFileAnswer = FakeAnswer & {
    /**
     * The headers, like the content disposition naming a file.
     */
    headers?: Record<string, string>
};

/**
 * What a transmission of the fake ends with.
 */
type FakeTransmissionOutcome = NonNullable<FakeEBilanzBackendOptions['transmissionOutcome']>;

/**
 * Whether the fake can send: with a transmitter and a certificate, without a transmitter, or without a certificate.
 */
type FakeTransmitter = NonNullable<FakeEBilanzBackendOptions['transmitter']>;

const USER_ID: string = 'd8a03c4d-3e71-49fc-8adb-26f859eb4762';
const NO_TRANSMITTER: string = 'No transmitter is registered: provide an EBilanzTransmitterInterface with E_BILANZ_TRANSMITTER_DI_VARIANT, '
    + 'or file an export by hand and record it.';
const NO_CERTIFICATE: string = 'The ELSTER certificate of the company and its PIN need to be uploaded.';
const RUNNING: string = 'The E-Bilanz of the fiscal year is being sent, or filed by hand, right now.';
const NOT_KNOWN: string = 'A transmission of the E-Bilanz may have reached the tax administration, and its result is not known. Check it '
    + 'in ELSTER, then record the E-Bilanz as filed by hand, or confirm that the transmission did not arrive, before it is sent again.';
const TIMEOUT: string = 'The transmitter did not answer in time. The E-Bilanz may have reached the tax administration: check it in ELSTER.';
const REASON_MAX_LENGTH: number = 500;
// the PIN no certificate of the fake opens, like a mistyped one, which it refuses at the field like the api
const WRONG_PIN: string = '000000';

// why the E-Bilanz can't be sent, as the state of the api says it
const UNAVAILABLE_REASONS: Record<FakeTransmitter, string | null> = {
    configured: null,
    missing: NO_TRANSMITTER,
    'no-certificate': NO_CERTIFICATE
};

/**
 * The E-Bilanz routes of an api for the specs and stories, which keeps the records, the account mappings and the
 * certificate in memory and answers like the routes in the README of this library, for the E-Bilanz 2025 of the
 * fixtures: it states money in transit once it is mapped, and the statement of changes in fixed assets once its figures
 * name the depreciation of the year. A preparation, an export and a transmission are refused with 409 like by the api:
 * while the E-Bilanz needs something, without a transmitter or a certificate, once the content prepared is filed, for
 * real until a test of the same content was accepted, while a transmission runs, and while one of the same kind has a
 * result that is not known. A preparation of a filed E-Bilanz needs its revisionStatus, which one not filed is refused
 * with. A certificate is refused at its PIN for the PIN 000000, which opens none, like a mistyped one.
 *
 * A transmission is answered with 202 and the record it started with, and has its result after the duration of the
 * options, in the `transmissions` of the state. It also answers the bookkeeping routes of the fixtures the E-Bilanz and
 * the fiscal years read, reopening a fiscal year with the refusals of the api, and the protocols at their url,
 * `<baseUrl>/<id>/files/protocol`.
 *
 * Provide it as the backend of the HttpClient with provide, after provideHttpClient.
 */
export class FakeEBilanzBackend {
    /**
     * Every request to the E-Bilanz routes it answered, and to reopen a fiscal year, in order, to check what was sent.
     */
    readonly requests: HttpRequest<unknown>[] = [];

    private readonly baseUrl: string = new URL(E_BILANZ_BASE_URL, document.baseURI).pathname;

    private readonly booksUrl: string = new URL(BOOKKEEPING_BASE_URL, document.baseURI).pathname;

    private readonly exporters: EBilanzExporterModel[];

    private readonly transmissionOutcome: FakeTransmissionOutcome;

    private readonly transmissionDurationInMs: number;

    private readonly withoutTaxonomy: boolean;

    private readonly balanceSheetEmpty: boolean;

    private readonly fixedAssetTaxValueBelowZero: boolean;

    private readonly corporateTaxReturn: boolean;

    private readonly accountingStandardProposal: EBilanzAccountingStandardProposalModel | null;

    private readonly grantedActions: (EBilanzObligationAction | BookkeepingObligationAction)[];

    private transmitter: FakeTransmitter;

    private certificateUploadedAt: string | null;

    // the certificate uploaded, by its name, type and size, which no url downloads
    private certificateFile: FileReference | null;

    private mappings: EBilanzAccountMappingModel[] = [];

    private readonly filings: EBilanzFilingModel[] = [];

    // the days the obligations recorded by hand were done on, by the conformance and the name of each
    private readonly fulfillments: Map<string, string> = new Map();

    private fiscalYears: FiscalYearModel[];

    // the preparations of the stage the books changed since
    private readonly stalePreparationIds: Set<string> = new Set();

    private nextId: number = 1;

    constructor(options: FakeEBilanzBackendOptions = {}) {
        this.transmitter = options.transmitter ?? 'missing';
        this.exporters = options.exporters ?? [XBRL_EXPORTER];
        this.transmissionOutcome = options.transmissionOutcome ?? 'accepted';
        this.transmissionDurationInMs = options.transmissionDurationInMs ?? 3000;
        this.withoutTaxonomy = options.withoutTaxonomy ?? false;
        this.balanceSheetEmpty = options.balanceSheetEmpty ?? false;
        this.fixedAssetTaxValueBelowZero = options.fixedAssetTaxValueBelowZero ?? false;
        this.corporateTaxReturn = options.corporateTaxReturn ?? false;
        this.accountingStandardProposal = options.accountingStandardProposal === undefined
            ? { accountingStandard: EBilanzAccountingStandard.UNIFIED, fiscalYearId: null }
            : options.accountingStandardProposal;
        this.grantedActions = options.grantedActions ?? [...Object.values(EBilanzObligationAction), BookkeepingObligationAction.FULFILL];
        this.certificateUploadedAt = this.transmitter === 'configured' ? '2026-02-20T08:00:00.000Z' : null;
        this.certificateFile = this.transmitter === 'configured'
            ? { name: 'acme-software.pfx', mimeType: 'application/x-pkcs12', size: 4210, url: null }
            : null;
        this.fiscalYears = FISCAL_YEARS.map(fiscalYear => options.laterYearClosed === true && fiscalYear.id === FISCAL_YEAR_IDS.year2026
            ? { ...fiscalYear, closedAt: new Date('2027-02-15T10:00:00.000Z') }
            : fiscalYear);
        this.startAt(options.stage ?? 'unprepared', options.booksChanged ?? false);
        if (options.transitMapped === true) {
            const accountId: string = ACCOUNT_IDS.transit;
            this.mappings = [{ id: this.resolveId(), tenantId: TENANT_ID, accountId, position: TRANSIT_POSITION, creditPosition: null }];
        }
    }

    /**
     * Gets the records of the E-Bilanz 2025 it has now.
     * @returns The records, the earliest first.
     */
    getFilings(): EBilanzFilingModel[] {
        return [...this.filings];
    }

    /**
     * Gets the fiscal years it has now, which a reopening changes.
     * @returns The fiscal years, the earliest first.
     */
    getFiscalYears(): FiscalYearModel[] {
        return [...this.fiscalYears];
    }

    /**
     * Answers a request to the E-Bilanz routes, or to the bookkeeping routes the E-Bilanz and the fiscal years read, and
     * changes what it keeps like the api would.
     * @param request - The request.
     * @returns The answer, or undefined for a request to another url.
     */
    findAnswer(request: HttpRequest<unknown>): FakeFileAnswer | undefined {
        const path: string = new URL(request.url, document.baseURI).pathname;
        if (path.startsWith(`${this.booksUrl}/`)) {
            return this.findBookAnswer(request, path.slice(this.booksUrl.length + 1));
        }
        if (!path.startsWith(`${this.baseUrl}/`)) {
            return undefined;
        }
        this.requests.push(request);
        const segments: string[] = path.slice(this.baseUrl.length + 1).split('/')
            .map(segment => decodeURIComponent(segment));
        if (segments[1] === 'files' && segments[2] === 'protocol') {
            return request.method === 'GET' ? this.answerProtocol(segments[0] ?? '') : this.refuseRoute(request, path);
        }
        const route: string = `${request.method} ${segments[0] ?? ''}`;
        switch (route) {
            case 'GET fiscal-years':
            case 'POST fiscal-years': {
                return this.answerFiscalYear(request, segments[1] ?? '', segments[2]);
            }
            case 'GET settings': {
                return this.answerJson(this.getSettings());
            }
            case 'PUT settings': {
                return segments[1] === 'certificate' ? this.updateCertificate(request.body) : this.refuseRoute(request, path);
            }
            case 'GET account-mappings': {
                return this.answerJson(this.mappings);
            }
            case 'PUT account-mappings': {
                return this.updateMapping(segments[1] ?? '', request.body);
            }
            case 'DELETE account-mappings': {
                this.mappings = this.mappings.filter(mapping => mapping.accountId !== segments[1]);
                return { status: 204 };
            }
            default: {
                return this.refuseRoute(request, path);
            }
        }
    }

    /**
     * Provides it as the backend of the HttpClient, which answers right away. A request to another url fails with 404.
     * @returns The provider, after provideHttpClient.
     */
    provide(): Provider {
        return { provide: HttpBackend, useValue: this.createBackend() };
    }

    /**
     * Creates the backend of the HttpClient that answers with it, right away. A request to another url fails with 404.
     * @returns The backend.
     */
    createBackend(): HttpBackend {
        // the backend, not an interceptor, like HttpTestingUtilities.provideBackend, with the headers of a file
        return {
            handle: request => {
                const answer: FakeFileAnswer = this.findAnswer(request) ?? { status: 404 };
                if (answer.status >= 400) {
                    return throwError(() => new HttpErrorResponse({ status: answer.status, error: answer.body, url: request.url }));
                }
                const headers: HttpHeaders = new HttpHeaders(answer.headers);
                return of(new HttpResponse({ status: answer.status, body: answer.body ?? null, headers, url: request.url }));
            }
        };
    }

    private findBookAnswer(request: HttpRequest<unknown>, path: string): FakeAnswer | undefined {
        const segments: string[] = path.split('/');
        if (request.method === 'POST' && segments[0] === 'fiscal-years' && segments[2] === 'reopening') {
            this.requests.push(request);
            return this.reopen(segments[1] ?? '', request.body);
        }
        if (segments[0] === 'fiscal-years' && segments[2] === 'obligations') {
            this.requests.push(request);
            return this.answerObligations(request, segments[1] ?? '', segments.slice(3));
        }
        const answers: Record<string, unknown> = {
            'GET settings': SETTINGS,
            'GET fiscal-years': this.fiscalYears,
            'GET accounts': ACCOUNTS,
            'GET obligation-kinds': [
{
    conformance: 'e-bilanz',
    name: 'e-bilanz',
    actions: [EBilanzObligationAction.PREPARE, EBilanzObligationAction.TRANSMIT, EBilanzObligationAction.MANAGE]
} satisfies BookkeepingObligationKindModel<EBilanzObligationAction>
            ],
            'GET posting-rule-sets': [POSTING_RULE_SET_2026],
            'GET vat-purchase-accounts': [],
            'GET reports/trial-balance': TRIAL_BALANCE_2025,
            // the statements of the open fiscal year, which the annual statement shows
            [`GET fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms`]: STATEMENT_FORMS_2026,
            'GET reports/balance-sheet': BALANCE_SHEET_2026,
            'GET reports/income-statement': INCOME_STATEMENT_2026,
            ...Object.fromEntries(this.fiscalYears.map(fiscalYear => [`GET fiscal-years/${fiscalYear.id}/closing-proposals`, []])),
            ...Object.fromEntries(this.fiscalYears.map(
                fiscalYear => [`GET fiscal-years/${fiscalYear.id}/closing-result-account`, { resultAccountId: null }]
            ))
        };
        const answer: unknown = answers[`${request.method} ${path}`];
        return answer == undefined ? undefined : { status: 200, body: toJson(answer) };
    }

    private answerFiscalYear(request: HttpRequest<unknown>, fiscalYearId: string, action: string = ''): FakeFileAnswer {
        if (!this.fiscalYears.some(fiscalYear => fiscalYear.id === fiscalYearId)) {
            return FakeEBilanzBackend.refuse(404, 'NotFoundError', `There is no fiscal year ${fiscalYearId}.`);
        }
        switch (`${request.method} ${action}`) {
            case 'GET ': {
                return this.answerJson(this.resolveState(fiscalYearId));
            }
            case 'POST preview': {
                return this.answerPreview(fiscalYearId, request.body);
            }
            case 'POST preparation': {
                return this.prepare(fiscalYearId, request.body);
            }
            case 'GET export': {
                return this.answerExport(fiscalYearId, request.params.get('exporter'));
            }
            case 'POST test-transmission': {
                return this.transmit(fiscalYearId, true);
            }
            case 'POST transmission': {
                return this.transmit(fiscalYearId, false);
            }
            case 'POST transmission-not-received': {
                return this.recordNotReceived(fiscalYearId);
            }
            case 'POST filed-elsewhere': {
                return this.recordFiledElsewhere(fiscalYearId);
            }
            case 'POST manual-filing': {
                return this.recordManualFiling(fiscalYearId, request.body);
            }
            default: {
                return this.refuseRoute(request, request.url);
            }
        }
    }

    private resolveState(fiscalYearId: string): EBilanzStateModel {
        const filings: EBilanzFilingModel[] = this.findFilings(fiscalYearId);
        const preparation: EBilanzFilingModel | undefined = this.findPreparation(fiscalYearId);
        const current: EBilanzPreviewModel | undefined = preparation?.input == undefined
            ? undefined
            : this.resolvePreview(preparation.input);
        return {
            fiscalYearId,
            deadline: fiscalYearId === FISCAL_YEAR_IDS.year2025 ? DEADLINE_2025 : '2027-07-31T00:00:00.000Z',
            content: preparation?.content ?? null,
            findings: current?.findings ?? [],
            filings,
            transmissions: FakeEBilanzBackend.resolveTransmissions(filings),
            preparationId: preparation?.id ?? null,
            preparationCurrent: preparation != undefined && this.isCurrent(preparation),
            filed: filings.some(filing => FakeEBilanzBackend.isFiling(filing)),
            transmitterConfigured: this.transmitter === 'configured',
            transmitterRegistered: this.transmitter !== 'missing',
            transmitterUnavailableReason: UNAVAILABLE_REASONS[this.transmitter],
            exporters: this.exporters,
            taxonomyVersion: this.withoutTaxonomy ? null : '6.9',
            ...this.accountingStandardProposal == undefined ? {} : { accountingStandardProposal: this.accountingStandardProposal }
        };
    }

    private answerPreview(fiscalYearId: string, body: unknown): FakeAnswer {
        const input: EBilanzPreparationInputModel | FakeAnswer = this.readInput(fiscalYearId, body);
        return 'status' in input ? input : this.answerJson(this.resolvePreview(input));
    }

    // the checks of the api in its order: the revision status, then the findings
    private prepare(fiscalYearId: string, body: unknown): FakeAnswer {
        const input: EBilanzPreparationInputModel | FakeAnswer = this.readInput(fiscalYearId, body);
        if ('status' in input) {
            return input;
        }
        const filed: EBilanzFilingModel | undefined = this.findFilings(fiscalYearId).filter(filing => FakeEBilanzBackend.isFiling(filing))
            .at(-1);
        const revisionStatus: EBilanzRevisionStatus = input.revisionStatus ?? EBilanzRevisionStatus.ORIGINAL;
        if (filed == undefined && revisionStatus !== EBilanzRevisionStatus.ORIGINAL) {
            return FakeEBilanzBackend.refuse(
                409,
                'ConflictError',
                'The E-Bilanz of the fiscal year is not filed, so it is prepared without a revisionStatus correcting one.'
            );
        }
        if (filed != undefined && revisionStatus === EBilanzRevisionStatus.ORIGINAL) {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', 'The E-Bilanz of the fiscal year is filed, so a preparation corrects it '
                + 'and needs its revisionStatus: corrected, changed, corrected-and-changed, more-detail or other-correction.');
        }
        const preview: EBilanzPreviewModel = this.resolvePreview(input);
        if (preview.findings.length) {
            const needs: string = preview.findings.map(finding => finding.message).join(' ');
            return FakeEBilanzBackend.refuse(409, 'ConflictError', `The E-Bilanz needs the following before it can be prepared: ${needs}`);
        }
        return this.answerJson(this.createFiling(fiscalYearId, EBilanzFilingKind.PREPARED, {
            contentHash: FakeEBilanzBackend.resolveHash(preview),
            content: preview.content,
            input: {
                accountingStandard: input.accountingStandard,
                taxonomyVersion: '6.9',
                fixedAssets: input.fixedAssets ?? [],
                revisionStatus
            },
            correctsFilingId: filed?.id ?? null
        }));
    }

    private answerExport(fiscalYearId: string, exporterName: string | null): FakeFileAnswer {
        const exporter: EBilanzExporterModel | undefined = this.exporters.find(candidate => candidate.name === exporterName);
        if (exporter == undefined) {
            const message: string = `The exporter ${exporterName ?? ''} of the E-Bilanz needs to be registered with `
                + 'E_BILANZ_EXPORTER_DI_VARIANT.';
            return FakeEBilanzBackend.refuse(409, 'ConflictError', message);
        }
        const refusal: FakeAnswer | undefined = this.findPreparationRefusal(fiscalYearId);
        if (refusal != undefined) {
            return refusal;
        }
        return {
            status: 200,
            body: new Blob(['<xbrli:xbrl/>'], { type: exporter.mimeType }),
            headers: { 'content-disposition': `attachment; filename="e-bilanz-2025-01-01-2025-12-31.${exporter.fileExtension}"` }
        };
    }

    private answerProtocol(filingId: string): FakeFileAnswer {
        const filing: EBilanzFilingModel | undefined = this.filings.find(candidate => candidate.id === filingId);
        if (filing?.protocol == undefined) {
            return FakeEBilanzBackend.refuse(404, 'NotFoundError', `The record ${filingId} has no protocol.`);
        }
        return {
            status: 200,
            body: new Blob(['%PDF-1.7'], { type: filing.protocol.mimeType }),
            headers: {
                'content-type': filing.protocol.mimeType,
                'content-disposition': `attachment; filename="${filing.protocol.name}"`
            }
        };
    }

    // the checks of the api in its order: the transmitter, the certificate, the preparation, the filing, a transmission
    // running, one of the same kind not known, and the test
    private transmit(fiscalYearId: string, test: boolean): FakeAnswer {
        if (this.transmitter === 'missing') {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', NO_TRANSMITTER);
        }
        if (this.transmitter === 'no-certificate') {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', NO_CERTIFICATE);
        }
        const refusal: FakeAnswer | undefined = this.findPreparationRefusal(fiscalYearId)
            ?? this.findFiledRefusal(fiscalYearId)
            ?? this.findRunningRefusal(fiscalYearId);
        if (refusal != undefined) {
            return refusal;
        }
        const filings: EBilanzFilingModel[] = this.findFilings(fiscalYearId);
        const manualFiling: number = filings.map(filing => filing.kind).lastIndexOf(EBilanzFilingKind.MANUAL_FILING);
        const notKnown: boolean = FakeEBilanzBackend.resolveTransmissions(filings).some(transmission => transmission.test === test
            && FakeEBilanzBackend.isNotKnown(transmission)
            && filings.findIndex(filing => filing.id === transmission.id) > manualFiling);
        if (notKnown) {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', NOT_KNOWN);
        }
        const preparation: EBilanzFilingModel | undefined = this.findPreparation(fiscalYearId);
        const tested: boolean = filings.some(filing => {
            return filing.kind === EBilanzFilingKind.TEST_TRANSMISSION
                && filing.succeeded
                && filing.contentHash === preparation?.contentHash;
        });
        if (!test && !tested) {
            return FakeEBilanzBackend.refuse(
                409,
                'ConflictError',
                'The E-Bilanz needs to be sent as a test and accepted before it is sent for real.'
            );
        }
        const started: EBilanzFilingModel = this.startTransmission(fiscalYearId, test);
        // the api sends in the background, and answers once the start is recorded
        setTimeout(() => this.recordResult(started, this.transmissionOutcome), this.transmissionDurationInMs);
        return { status: 202, body: toJson(started) };
    }

    private startTransmission(fiscalYearId: string, test: boolean): EBilanzFilingModel {
        const preparation: EBilanzFilingModel | undefined = this.findPreparation(fiscalYearId);
        return this.createFiling(fiscalYearId, test ? EBilanzFilingKind.TEST_TRANSMISSION : EBilanzFilingKind.TRANSMISSION, {
            preparationId: preparation?.id ?? null,
            contentHash: preparation?.contentHash ?? '',
            status: EBilanzTransmissionStatus.TRANSMITTING,
            mayHaveBeenSent: true,
            succeeded: false
        });
    }

    // what the transmitter answered or threw, as the api records it
    private recordResult(started: EBilanzFilingModel, outcome: FakeTransmissionOutcome): EBilanzFilingModel {
        const test: boolean = started.kind === EBilanzFilingKind.TEST_TRANSMISSION;
        // the ticket counts like the records, by the record the transmission started with
        const ticket: string = `${test ? 'TT' : 'ET'}-2025-${started.id.slice(-4)}`;
        switch (outcome) {
            case 'accepted': {
                return this.createResult(
                    started,
                    { status: EBilanzTransmissionStatus.ACCEPTED, succeeded: true, ticket },
                    test ? undefined : 'transmission-protocol-2025.pdf'
                );
            }
            case 'refused': {
                return this.createResult(started, {
                    status: EBilanzTransmissionStatus.REFUSED,
                    ticket,
                    messages: ['Die Steuernummer 1121081508150 ist für das Finanzamt 1121 ungültig.']
                });
            }
            case 'failed': {
                const message: string = 'The connection to ELSTER was reset while the E-Bilanz was sent.';
                return this.createResult(started, {
                    status: EBilanzTransmissionStatus.FAILED,
                    error: { name: 'Error', message, paragraphs: [message, 'read ECONNRESET'] }
                });
            }
            case 'not-sent': {
                const message: string = 'The ELSTER certificate could not be read: its PIN is wrong.';
                return this.createResult(started, {
                    status: EBilanzTransmissionStatus.FAILED,
                    mayHaveBeenSent: false,
                    error: { name: 'EBilanzNotSentError', message, paragraphs: [message] }
                });
            }
            case 'unknown': {
                return this.createResult(started, {
                    status: EBilanzTransmissionStatus.UNKNOWN,
                    error: { name: 'EBilanzTransmissionTimeoutError', message: TIMEOUT, paragraphs: [TIMEOUT] }
                });
            }
        }
    }

    private createResult(started: EBilanzFilingModel, values: Partial<EBilanzFilingModel>, protocol?: string): EBilanzFilingModel {
        return this.createFiling(started.fiscalYearId, started.kind, {
            preparationId: started.preparationId,
            contentHash: started.contentHash,
            transmissionId: started.id,
            mayHaveBeenSent: true,
            succeeded: false,
            ...values
        }, protocol);
    }

    private recordNotReceived(fiscalYearId: string): FakeAnswer {
        const running: FakeAnswer | undefined = this.findRunningRefusal(fiscalYearId);
        if (running != undefined) {
            return running;
        }
        const filings: EBilanzFilingModel[] = this.findFilings(fiscalYearId);
        const notKnown: EBilanzTransmissionModel[] = FakeEBilanzBackend.resolveTransmissions(filings)
            .filter(transmission => FakeEBilanzBackend.isNotKnown(transmission));
        if (!notKnown.length) {
            return FakeEBilanzBackend.refuse(
                409,
                'ConflictError',
                'The fiscal year has no transmission of the E-Bilanz whose result is not known.'
            );
        }
        const records: EBilanzFilingModel[] = notKnown.flatMap(transmission => filings.find(filing => filing.id === transmission.id) ?? [])
            .map(started => this.createResult(started, { status: EBilanzTransmissionStatus.NOT_RECEIVED, mayHaveBeenSent: false }));
        return this.answerJson(records);
    }

    // only while the E-Bilanz has no records, as the api refuses it after
    private recordFiledElsewhere(fiscalYearId: string): FakeAnswer {
        if (this.findFilings(fiscalYearId).length) {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', 'The E-Bilanz of the fiscal year has records here already, so it is '
                + 'recorded as filed by hand rather than as filed elsewhere.');
        }
        return this.answerJson(this.createFiling(fiscalYearId, EBilanzFilingKind.FILED_ELSEWHERE, {
            preparationId: null,
            contentHash: '',
            filedAt: null
        }));
    }

    private recordManualFiling(fiscalYearId: string, body: unknown): FakeAnswer {
        const protocol: unknown = body instanceof FormData ? body.get('protocol') : undefined;
        if (!(protocol instanceof File)) {
            return FakeEBilanzBackend.refuse(400, 'ValidationError', 'protocol is required');
        }
        // the api takes it without one until zibri 4.0, which records no day
        const filedAt: unknown = body instanceof FormData ? body.get('filedAt') : undefined;
        if (filedAt != undefined && (typeof filedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(filedAt))) {
            return FakeEBilanzBackend.refuse(400, 'BadRequestError', 'The filedAt needs to be a day without a time, such as 2026-03-31.');
        }
        const refusal: FakeAnswer | undefined = this.findRunningRefusal(fiscalYearId)
            ?? this.findPreparationRefusal(fiscalYearId)
            ?? this.findFiledRefusal(fiscalYearId);
        if (refusal != undefined) {
            return refusal;
        }
        const preparation: EBilanzFilingModel | undefined = this.findPreparation(fiscalYearId);
        return this.answerJson(this.createFiling(fiscalYearId, EBilanzFilingKind.MANUAL_FILING, {
            preparationId: preparation?.id ?? null,
            contentHash: preparation?.contentHash ?? '',
            filedAt: filedAt == undefined ? null : `${filedAt}T00:00:00.000Z`
        }, protocol.name));
    }

    // the checks of the books first, then those of the E-Bilanz, the conformance of the fiscal year
    private reopen(fiscalYearId: string, body: unknown): FakeAnswer {
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYears.find(candidate => candidate.id === fiscalYearId);
        if (fiscalYear == undefined) {
            return FakeEBilanzBackend.refuse(404, 'NotFoundError', `There is no fiscal year ${fiscalYearId}.`);
        }
        const reason: unknown = typeof body === 'object' && body != undefined ? Reflect.get(body, 'reason') : undefined;
        const forCorrection: boolean = typeof body === 'object' && body != undefined && Reflect.get(body, 'forCorrection') === true;
        if (typeof reason !== 'string' || !reason.length || reason.length > REASON_MAX_LENGTH) {
            return FakeEBilanzBackend.refuse(400, 'ValidationError', `reason needs to be 1 to ${REASON_MAX_LENGTH} characters long`);
        }
        if (fiscalYear.closedAt == undefined) {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', `The fiscal year from ${FakeEBilanzBackend.formatDay(fiscalYear.start)} `
                + `to ${FakeEBilanzBackend.formatDay(fiscalYear.end)} is open, and only a closed one is reopened.`);
        }
        const next: FiscalYearModel | undefined = this.fiscalYears
            .find(candidate => candidate.start.getTime() > fiscalYear.end.getTime());
        if (next?.closedAt != undefined) {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', `The fiscal year from ${FakeEBilanzBackend.formatDay(next.start)} to `
                + `${FakeEBilanzBackend.formatDay(next.end)} needs to be reopened before the fiscal year before it, as it opened with `
                + 'its closing.');
        }
        const refusal: FakeAnswer | undefined = this.findReopeningRefusal(fiscalYearId, forCorrection);
        if (refusal != undefined) {
            return refusal;
        }
        const reopened: FiscalYearModel = { ...fiscalYear, closedAt: null, reopenings: fiscalYear.reopenings + 1 };
        this.fiscalYears = this.fiscalYears.map(candidate => candidate.id === fiscalYearId ? reopened : candidate);
        // the reversals are left out, which the views of the fiscal years don't show
        const result: FiscalYearReopeningResultModel = {
            fiscalYear: reopened,
            nextFiscalYear: next ?? null,
            closingReversal: null,
            openingReversal: null
        };
        return this.answerJson(result);
    }

    private findReopeningRefusal(fiscalYearId: string, forCorrection: boolean): FakeAnswer | undefined {
        const filings: EBilanzFilingModel[] = this.findFilings(fiscalYearId);
        const running: FakeAnswer | undefined = this.findRunningRefusal(fiscalYearId);
        if (running != undefined) {
            return running;
        }
        if (FakeEBilanzBackend.resolveTransmissions(filings).some(transmission => FakeEBilanzBackend.isNotKnown(transmission))) {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', 'A transmission of the E-Bilanz of the fiscal year may have reached '
                + 'the tax administration, and its result is not known. Settle it before the fiscal year is reopened.');
        }
        const filed: boolean = filings.some(filing => FakeEBilanzBackend.isFiling(filing));
        if (filed && !forCorrection) {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', 'The E-Bilanz of the fiscal year is filed, and the fiscal year is '
                + 'reopened only to correct it, with forCorrection.');
        }
        return !filed && forCorrection
            ? FakeEBilanzBackend.refuse(409, 'ConflictError', 'The E-Bilanz of the fiscal year is not filed, so there is nothing to '
            + 'correct: reopen it without forCorrection.')
            : undefined;
    }

    private updateCertificate(body: unknown): FakeAnswer {
        const certificate: unknown = body instanceof FormData ? body.get('certificate') : undefined;
        const pin: unknown = body instanceof FormData ? body.get('pin') : undefined;
        // a PIN alone corrects the one of the certificate uploaded
        const withoutCertificate: boolean = !(certificate instanceof File) && this.certificateFile == undefined;
        if (withoutCertificate || typeof pin !== 'string' || pin.length < 6 || pin.length > 128) {
            return FakeEBilanzBackend.refuse(
                400,
                'ValidationError',
                'certificate is required, and pin needs to be 6 to 128 characters long'
            );
        }
        if (pin === WRONG_PIN) {
            const message: string = 'The PIN needs to be the one of the certificate.';
            return FakeEBilanzBackend.refuse(400, 'ValidationError', message, [{ key: 'pin', code: 'pin', message }]);
        }
        if (certificate instanceof File) {
            this.certificateUploadedAt = this.resolveMoment();
            this.certificateFile = { name: certificate.name, mimeType: certificate.type, size: certificate.size, url: null };
        }
        if (this.transmitter === 'no-certificate') {
            this.transmitter = 'configured';
        }
        return this.answerJson(this.getSettings());
    }

    private updateMapping(accountId: string, body: unknown): FakeAnswer {
        const position: unknown = typeof body === 'object' && body != undefined ? Reflect.get(body, 'position') : undefined;
        const creditPosition: unknown = typeof body === 'object' && body != undefined
            ? Reflect.get(body, 'creditPosition')
            : undefined;
        if (typeof position !== 'string' || position === '') {
            return FakeEBilanzBackend.refuse(400, 'ValidationError', 'position is required');
        }
        if (!ACCOUNTS.some(account => account.id === accountId)) {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', `The account ${accountId} needs to be an account of the books.`);
        }
        const existing: EBilanzAccountMappingModel | undefined = this.mappings.find(mapping => mapping.accountId === accountId);
        const mapping: EBilanzAccountMappingModel = {
            id: existing?.id ?? this.resolveId(),
            tenantId: TENANT_ID,
            accountId,
            position,
            creditPosition: typeof creditPosition === 'string' ? creditPosition : null
        };
        this.mappings = [...this.mappings.filter(candidate => candidate.accountId !== accountId), mapping];
        return this.answerJson(mapping);
    }

    private resolvePreview(input: EBilanzPreparationInputModel): EBilanzPreviewModel {
        // the api states the position the mapping names, which these books have one of
        const transitMapped: boolean = this.mappings
            .some(mapping => mapping.accountId === ACCOUNT_IDS.transit && mapping.position === TRANSIT_POSITION);
        const amount: string | undefined = input.fixedAssets
            ?.find(row => row.position === OFFICE_EQUIPMENT_POSITION)
            ?.values.find(value => value.column === DEPRECIATION_COLUMN)
            ?.amount;
        // decimals without trailing zeros, as the api writes them
        const depreciation: string | undefined = amount == undefined ? undefined : String(Number(amount));
        return {
            content: resolveEBilanzContent(
                input.accountingStandard,
                transitMapped,
                depreciation,
                input.revisionStatus ?? EBilanzRevisionStatus.ORIGINAL
            ),
            findings: this.balanceSheetEmpty
                ? [BALANCE_SHEET_EMPTY_FINDING]
                : this.fixedAssetTaxValueBelowZero ? [FIXED_ASSET_TAX_VALUE_FINDING] : resolveEBilanzFindings(transitMapped, depreciation)
        };
    }

    // the body as the api validates it: a closed fiscal year, one of the balance sheets, figures of rows and a revision
    // status
    private readInput(fiscalYearId: string, body: unknown): EBilanzPreparationInputModel | FakeAnswer {
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYears.find(candidate => candidate.id === fiscalYearId);
        if (fiscalYearId !== FISCAL_YEAR_IDS.year2025 || fiscalYear?.closedAt == undefined) {
            return FakeEBilanzBackend.refuse(
                409,
                'ConflictError',
                'The E-Bilanz states a closed fiscal year: close the fiscal year first.'
            );
        }
        const value: (key: string) => unknown = key => typeof body === 'object' && body != undefined ? Reflect.get(body, key) : undefined;
        const accountingStandard: EBilanzAccountingStandard | undefined = Object.values(EBilanzAccountingStandard)
            .find(standard => standard === value('accountingStandard'));
        if (accountingStandard == undefined) {
            return FakeEBilanzBackend.refuse(400, 'ValidationError', 'accountingStandard needs to be one of unified, tax');
        }
        const revisionStatus: EBilanzRevisionStatus | undefined = Object.values(EBilanzRevisionStatus)
            .find(status => status === value('revisionStatus'));
        if (value('revisionStatus') != undefined && revisionStatus == undefined) {
            const statuses: string = Object.values(EBilanzRevisionStatus).join(', ');
            return FakeEBilanzBackend.refuse(400, 'ValidationError', `revisionStatus needs to be one of ${statuses}`);
        }
        const fixedAssets: unknown = value('fixedAssets');
        return {
            accountingStandard,
            fixedAssets: Array.isArray(fixedAssets) ? fixedAssets.filter(row => FakeEBilanzBackend.isFigureRow(row)) : [],
            ...revisionStatus == undefined ? {} : { revisionStatus }
        };
    }

    private findPreparationRefusal(fiscalYearId: string): FakeAnswer | undefined {
        const preparation: EBilanzFilingModel | undefined = this.findPreparation(fiscalYearId);
        if (preparation == undefined) {
            return FakeEBilanzBackend.refuse(409, 'ConflictError', 'The E-Bilanz of the fiscal year needs to be prepared first.');
        }
        return this.isCurrent(preparation)
            ? undefined
            : FakeEBilanzBackend.refuse(
                409,
                'ConflictError',
                'The books state the E-Bilanz otherwise than it was prepared: prepare it again.'
            );
    }

    private findFiledRefusal(fiscalYearId: string): FakeAnswer | undefined {
        const preparation: EBilanzFilingModel | undefined = this.findPreparation(fiscalYearId);
        const filed: boolean = this.filings
            .some(filing => filing.contentHash === preparation?.contentHash && FakeEBilanzBackend.isFiling(filing));
        return filed ? FakeEBilanzBackend.refuse(409, 'ConflictError', 'The E-Bilanz of the fiscal year is filed as prepared.') : undefined;
    }

    // a running transmission holds the lease of the fiscal year, which every other transmission and filing waits for
    private findRunningRefusal(fiscalYearId: string): FakeAnswer | undefined {
        const running: boolean = FakeEBilanzBackend.resolveTransmissions(this.findFilings(fiscalYearId))
            .some(transmission => transmission.status === EBilanzTransmissionStatus.TRANSMITTING);
        return running ? FakeEBilanzBackend.refuse(409, 'ConflictError', RUNNING) : undefined;
    }

    private findFilings(fiscalYearId: string): EBilanzFilingModel[] {
        return this.filings.filter(filing => filing.fiscalYearId === fiscalYearId);
    }

    private findPreparation(fiscalYearId: string): EBilanzFilingModel | undefined {
        return this.findFilings(fiscalYearId).filter(filing => filing.kind === EBilanzFilingKind.PREPARED)
            .at(-1);
    }

    // an open fiscal year states no E-Bilanz, like once it is reopened
    private isCurrent(preparation: EBilanzFilingModel): boolean {
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYears.find(candidate => candidate.id === preparation.fiscalYearId);
        const stale: boolean = this.stalePreparationIds.has(preparation.id) || fiscalYear?.closedAt == undefined;
        return !stale
            && preparation.input != undefined
            && FakeEBilanzBackend.resolveHash(this.resolvePreview(preparation.input)) === preparation.contentHash;
    }

    private getSettings(): EBilanzCertificateSettingsModel {
        return {
            certificateFile: this.certificateFile,
            certificateUploadedAt: this.certificateUploadedAt,
            certificateUploadedBy: this.certificateUploadedAt == undefined ? null : USER_ID
        };
    }

    private createFiling(
        fiscalYearId: string,
        kind: EBilanzFilingKind,
        values: Partial<EBilanzFilingModel>,
        protocol?: string
    ): EBilanzFilingModel {
        const id: string = this.resolveId();
        const filing: EBilanzFilingModel = {
            id,
            tenantId: TENANT_ID,
            chainSequence: this.filings.length + 1,
            chainHash: `fake-${id}`,
            retainUntil: '2036-01-01T00:00:00.000Z',
            archivedFiles: [],
            fiscalYearId,
            end: '2025-12-31T00:00:00.000Z',
            kind,
            preparationId: null,
            contentHash: '',
            content: null,
            input: null,
            correctsFilingId: null,
            status: null,
            transmissionId: null,
            mayHaveBeenSent: false,
            error: null,
            succeeded: true,
            ticket: null,
            messages: [],
            // the download route of the api, below its baseUrl
            protocol: protocol == undefined
                ? null
                : { name: protocol, mimeType: 'application/pdf', size: 8, url: `${E_BILANZ_BASE_URL}/${id}/files/protocol` },
            createdBy: USER_ID,
            createdAt: this.resolveMoment(),
            ...values
        };
        this.filings.push(filing);
        return filing;
    }

    // the records of a stage, as the routes would have made them
    private startAt(stage: NonNullable<FakeEBilanzBackendOptions['stage']>, booksChanged: boolean): void {
        if (stage === 'unprepared') {
            return;
        }
        const transitMapping: EBilanzAccountMappingModel = {
            id: this.resolveId(),
            tenantId: TENANT_ID,
            accountId: ACCOUNT_IDS.transit,
            position: TRANSIT_POSITION,
            creditPosition: null
        };
        this.mappings = [transitMapping];
        const depreciation: EBilanzFixedAssetInputModel = {
            position: OFFICE_EQUIPMENT_POSITION,
            values: [{ column: DEPRECIATION_COLUMN, amount: '200.00' }]
        };
        const figures: EBilanzFixedAssetInputModel[] = [depreciation];
        this.prepare(FISCAL_YEAR_IDS.year2025, { accountingStandard: EBilanzAccountingStandard.UNIFIED, fixedAssets: figures });
        if (stage !== 'prepared') {
            this.recordResult(this.startTransmission(FISCAL_YEAR_IDS.year2025, true), 'accepted');
        }
        if (stage !== 'prepared' && stage !== 'tested') {
            const started: EBilanzFilingModel = this.startTransmission(FISCAL_YEAR_IDS.year2025, false);
            if (stage === 'sending') {
                setTimeout(() => this.recordResult(started, this.transmissionOutcome), this.transmissionDurationInMs);
            }
            else {
                this.recordResult(started, stage === 'unknown' ? 'unknown' : 'accepted');
            }
        }
        if (booksChanged) {
            for (const filing of this.filings.filter(candidate => candidate.kind === EBilanzFilingKind.PREPARED)) {
                this.stalePreparationIds.add(filing.id);
            }
        }
        if (stage === 'correcting') {
            // the books changed since it was filed, and the correction states that it fixes an error
            this.stalePreparationIds.add(this.findPreparation(FISCAL_YEAR_IDS.year2025)?.id ?? '');
            this.prepare(FISCAL_YEAR_IDS.year2025, {
                accountingStandard: EBilanzAccountingStandard.UNIFIED,
                fixedAssets: figures,
                revisionStatus: EBilanzRevisionStatus.CORRECTED
            });
        }
    }

    // what a closed fiscal year asks for like the api of a UG would: its E-Bilanz, fulfilled once it is filed, and
    // adopting and disclosing its annual accounts, recorded by hand.
    private answerObligations(request: HttpRequest<unknown>, fiscalYearId: string, path: string[]): FakeAnswer {
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYears.find(candidate => candidate.id === fiscalYearId);
        if (fiscalYear == undefined) {
            return this.refuseRoute(request, request.url);
        }
        if (path.length === 0 && request.method === 'GET') {
            return this.answerJson(this.resolveObligations(fiscalYear));
        }
        const [conformance = '', name = '', fulfillment] = path;
        const key: string = `${conformance} ${name}`;
        const obligation: BookkeepingObligationModel | undefined = this.resolveObligations(fiscalYear)
            .find(candidate => `${candidate.conformance} ${candidate.name}` === key);
        if (fulfillment === 'fill-in' && request.method === 'GET' && obligation?.fillIn === true) {
            return this.answerJson(
                conformance === 'gewstg'
                    ? FakeEBilanzBackend.resolveTradeTaxFillIn(fiscalYear)
                    : FakeEBilanzBackend.resolveFillIn(fiscalYear)
            );
        }
        if (fulfillment !== 'fulfillment' || obligation?.manual !== true) {
            return FakeEBilanzBackend.refuse(
                409,
                'ConflictError',
                'The fiscal year has no obligation of that name that is recorded by hand.'
            );
        }
        switch (request.method) {
            case 'PUT': {
                const fulfilledAt: unknown = typeof request.body === 'object' && request.body != undefined
                    ? Reflect.get(request.body, 'fulfilledAt')
                    : undefined;
                if (!(fulfilledAt instanceof Date)) {
                    return FakeEBilanzBackend.refuse(400, 'BadRequestError', 'fulfilledAt needs to be a date.');
                }
                this.fulfillments.set(key, fulfilledAt.toISOString());
                break;
            }
            case 'DELETE': {
                this.fulfillments.delete(key);
                break;
            }
            default: {
                return this.refuseRoute(request, request.url);
            }
        }
        return this.answerJson({ ...obligation, fulfilledAt: this.fulfillments.get(key) ?? null });
    }

    private resolveObligations(fiscalYear: FiscalYearModel): BookkeepingObligationModel[] {
        if (fiscalYear.closedAt == undefined) {
            return [];
        }
        const filed: EBilanzFilingModel | undefined = this.findFilings(fiscalYear.id).find(filing => FakeEBilanzBackend.isFiling(filing));
        const year: number = fiscalYear.end.getUTCFullYear();
        return [
            {
                conformance: 'e-bilanz',
                name: 'e-bilanz',
                description: 'Prepare the E-Bilanz of the fiscal year and file it with the tax administration, § 5b EStG.',
                dueOn: this.resolveState(fiscalYear.id).deadline,
                fulfilledAt: filed == undefined ? null : filed.filedAt ?? filed.createdAt,
                manual: false,
                grantedActions: this.grantedActions.filter(action => action !== BookkeepingObligationAction.FULFILL)
            },
            {
                conformance: 'hgb-corporation',
                name: 'adoption',
                description: 'Have the shareholders adopt the annual accounts of the fiscal year, § 42a (2) GmbHG.',
                dueOn: `${year + 1}-11-30T00:00:00.000Z`,
                fulfilledAt: this.fulfillments.get('hgb-corporation adoption') ?? null,
                manual: true,
                grantedActions: this.grantedActions.filter(action => action === BookkeepingObligationAction.FULFILL)
            },
            {
                conformance: 'hgb-corporation',
                name: 'disclosure',
                description: 'Submit the annual accounts of the fiscal year to the company register, or deposit the balance sheet '
                    + 'of a micro corporation, § 325 (1a) and § 326 (2) HGB.',
                dueOn: `${year + 1}-12-31T00:00:00.000Z`,
                fulfilledAt: this.fulfillments.get('hgb-corporation disclosure') ?? null,
                manual: true,
                grantedActions: this.grantedActions.filter(action => action === BookkeepingObligationAction.FULFILL)
            },
            ...this.corporateTaxReturn
                ? [
                    {
                        conformance: 'kstg',
                        name: 'tax-return',
                        description: 'File the corporate income tax return of the fiscal year with the tax office, § 31 KStG and § 149 AO.',
                        dueOn: `${year + 1}-07-31T00:00:00.000Z`,
                        fulfilledAt: this.fulfillments.get('kstg tax-return') ?? null,
                        manual: true,
                        fillIn: true,
                        grantedActions: this.grantedActions.filter(action => action === BookkeepingObligationAction.FULFILL)
                    },
                    {
                        conformance: 'gewstg',
                        name: 'tax-return',
                        description: 'File the trade tax return of the fiscal year with the tax office, § 14a GewStG and § 149 AO.',
                        dueOn: `${year + 1}-07-31T00:00:00.000Z`,
                        fulfilledAt: this.fulfillments.get('gewstg tax-return') ?? null,
                        manual: true,
                        fillIn: true,
                        grantedActions: this.grantedActions.filter(action => action === BookkeepingObligationAction.FULFILL)
                    }
                ]
                : []
        ];
    }

    // how to fill in the corporate income tax return of a fiscal year, as the conformance kstg answers it
    private static resolveFillIn(fiscalYear: FiscalYearModel): BookkeepingObligationFillInModel {
        const year: number = fiscalYear.end.getUTCFullYear();
        return {
            title: `Körperschaftsteuererklärung ${year}`,
            hint: 'In Mein ELSTER unter „Formulare & Leistungen“, „Alle Formulare“: '
                + `die Körperschaftsteuererklärung ${year} mit den Anlagen GK und ZVE.`,
            warning: 'Die Zeilen stammen aus der Anleitung von ELSTER und aus Handbüchern, nicht aus den amtlichen Vordrucken, '
                + 'und sind nicht mit Mein ELSTER abgeglichen. Prüfen Sie jedes Feld vor dem Übermitteln.',
            sections: [
                {
                    form: 'Anlage GK',
                    title: 'Ermittlung der Einkünfte aus Gewerbebetrieb',
                    fields: [
                        {
                            line: '11',
                            code: null,
                            label: 'Jahresüberschuss/-fehlbetrag',
                            value: '14430',
                            note: 'Das Ergebnis der Gewinn- und Verlustrechnung.',
                            transmissionId: null
                        },
                        { line: '81', code: null, label: 'Körperschaftsteuer', value: '2550', note: null, transmissionId: null },
                        {
                            line: '90',
                            code: null,
                            label: 'Sonstige nicht abziehbare Aufwendungen',
                            value: '500',
                            note: 'Die Summe der Konten 4654 Bewirtung (500,00).',
                            transmissionId: null
                        }
                    ]
                },
                {
                    form: 'Anlage KSt 1 F',
                    title: 'Ermittlung des steuerlichen Einlagekontos, § 27 KStG',
                    fields: [
                        {
                            line: '42',
                            code: null,
                            label: 'Anfangsbestand des steuerlichen Einlagekontos (Spalte 3)',
                            value: '0',
                            note: 'Der Endbestand des Vorjahres, wie ihn der letzte Feststellungsbescheid nennt.',
                            transmissionId: null
                        },
                        {
                            line: '152',
                            code: null,
                            label: 'Endbestand des steuerlichen Einlagekontos zum Schluss des Wirtschaftsjahres (Spalte 3)',
                            value: '0',
                            note: 'Der Anfangsbestand mit den Einlagen des Wirtschaftsjahres. '
                                + 'Zurückgezahlte Einlagen kennt die Buchhaltung nicht.',
                            transmissionId: null
                        }
                    ]
                },
                {
                    form: 'Ohne bekannte Zeile',
                    title: 'Werte, die eingetragen werden, deren Feld aber nicht bekannt ist',
                    fields: [
                        {
                            line: null,
                            code: null,
                            label: 'Verlustabzug',
                            value: '3000',
                            note: 'Wohl in der Anlage Verluste oder der Anlage ZVE.',
                            transmissionId: null
                        },
                        {
                            line: null,
                            code: null,
                            label: 'Nennkapital zum Schluss des Wirtschaftsjahres',
                            value: '1000',
                            note: 'Das Gezeichnete Kapital laut Bilanz; eine Quelle nennt Zeile 18 der Anlage KSt 1 F, '
                                + 'die nicht bestätigt ist.',
                            transmissionId: null
                        }
                    ]
                }
            ],
            checks: [
                { label: 'Zu versteuerndes Einkommen', value: '17000' },
                { label: 'Körperschaftsteuer (15 %)', value: '2550,00' }
            ]
        };
    }

    // how to fill in the trade tax return of a fiscal year, as the conformance gewstg answers it
    private static resolveTradeTaxFillIn(fiscalYear: FiscalYearModel): BookkeepingObligationFillInModel {
        const year: number = fiscalYear.end.getUTCFullYear();
        return {
            title: `Gewerbesteuererklärung ${year}`,
            hint: `In Mein ELSTER unter „Formulare & Leistungen“, „Alle Formulare“: die Gewerbesteuererklärung ${year} (GewSt 1 A).`
                + ' Die Angaben zum Betrieb, die hebeberechtigte Gemeinde und die Hinzurechnungen und Kürzungen der §§ 8 und 9 GewStG,'
                + ' etwa von Zinsen und Mieten, sind hier nicht enthalten.',
            warning: `Die Zeilen und Kennzahlen stammen aus der Anleitung von ELSTER zur Gewerbesteuererklärung ${year}`
                + ' und aus anderen Quellen, nicht aus dem amtlichen Vordruck, und sind nicht mit Mein ELSTER'
                + ' abgeglichen. Prüfen Sie jedes Feld vor dem Übermitteln, am besten mit einer steuerberatenden Person.'
                + ' Die Beträge sind auf volle Euro gerundet.',
            sections: [
                {
                    form: 'GewSt 1 A',
                    title: 'Ermittlung des Gewerbeertrags',
                    fields: [
                        {
                            line: '39',
                            code: '10',
                            label: 'Gewinn aus Gewerbebetrieb vor Anwendung des § 7 Satz 4 GewStG',
                            value: '20000',
                            note: 'Die Einkünfte aus Gewerbebetrieb der Körperschaftsteuererklärung (Anlage GK, Zeile 300).',
                            transmissionId: null
                        }
                    ]
                },
                {
                    form: 'Ohne bekannte Zeile',
                    title: 'Werte, die eingetragen werden, deren Feld aber nicht bekannt ist',
                    fields: [
                        {
                            line: null,
                            code: null,
                            label: 'Abgezogener Gewerbeverlust',
                            value: '3000',
                            note: 'Der Gewerbeverlust aus Vorjahren, der vom Gewerbeertrag abgezogen wird, § 10a GewStG; '
                                + 'wohl im Abschnitt zur Feststellung des vortragsfähigen Gewerbeverlusts.',
                            transmissionId: null
                        }
                    ]
                }
            ],
            checks: [
                { label: 'Gewerbeertrag, auf volle 100 Euro abgerundet', value: '17000' },
                { label: 'Steuermessbetrag (3,5 %)', value: '595,00' },
                { label: 'Gewerbesteuer bei einem Hebesatz von 400 %', value: '2380,00' }
            ]
        };
    }

    private answerJson(body: unknown): FakeAnswer {
        return { status: 200, body: toJson(body) };
    }

    private refuseRoute(request: HttpRequest<unknown>, path: string): FakeAnswer {
        return FakeEBilanzBackend.refuse(404, 'NotFoundError', `There is no route ${request.method} ${path}.`);
    }

    private resolveId(): string {
        // apart from the ids of the other fixtures
        return `eb000000-0000-4000-8000-${String(this.nextId++).padStart(12, '0')}`;
    }

    // a minute after the one before, from a fixed moment, so specs and stories show the same moments every time
    private resolveMoment(): string {
        return new Date(Date.UTC(2026, 2, 2, 9, this.nextId)).toISOString();
    }

    // each record a transmission started with, with the latest record of its result, like the api
    private static resolveTransmissions(filings: EBilanzFilingModel[]): EBilanzTransmissionModel[] {
        return filings.filter(filing => filing.status === EBilanzTransmissionStatus.TRANSMITTING).map(started => {
            const result: EBilanzFilingModel | undefined = filings.filter(filing => filing.transmissionId === started.id).at(-1);
            return {
                id: started.id,
                test: started.kind === EBilanzFilingKind.TEST_TRANSMISSION,
                status: result?.status ?? EBilanzTransmissionStatus.TRANSMITTING,
                mayHaveBeenSent: result?.mayHaveBeenSent ?? true,
                startedBy: started.createdBy,
                startedAt: started.createdAt,
                result: result ?? null
            };
        });
    }

    private static isNotKnown(transmission: EBilanzTransmissionModel): boolean {
        return transmission.status === EBilanzTransmissionStatus.UNKNOWN
            || (transmission.status === EBilanzTransmissionStatus.FAILED && transmission.mayHaveBeenSent);
    }

    private static isFiling(filing: EBilanzFilingModel): boolean {
        return (filing.kind === EBilanzFilingKind.TRANSMISSION && filing.succeeded)
            || filing.kind === EBilanzFilingKind.MANUAL_FILING
            || filing.kind === EBilanzFilingKind.FILED_ELSEWHERE;
    }

    private static isFigureRow(row: unknown): row is EBilanzFixedAssetInputModel {
        return typeof row === 'object'
            && row != undefined
            && typeof Reflect.get(row, 'position') === 'string'
            && Array.isArray(Reflect.get(row, 'values'));
    }

    // stands for the SHA-256 of the api: the same content has the same hash
    private static resolveHash(preview: EBilanzPreviewModel): string {
        let hash: number = 0;
        for (const character of JSON.stringify(preview.content)) {
            hash = Math.trunc(Math.imul(31, hash) + (character.codePointAt(0) ?? 0));
        }
        return (hash >>> 0).toString(16);
    }

    private static formatDay(day: Date): string {
        return day.toISOString().slice(0, 10);
    }

    private static refuse(status: number, name: string, message: string, problems?: ValidationProblem[]): FakeAnswer {
        const body: ErrorResponseBody = { status, name, message, paragraphs: [message], problems };
        return { status, body };
    }
}