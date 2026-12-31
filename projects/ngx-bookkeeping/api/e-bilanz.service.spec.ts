import { HttpErrorResponse, HttpRequest, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { HttpTestingUtilities } from 'testing/http';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { EBilanzAccountingStandard,
    EBilanzAccountMappingModel,
    EBilanzCertificateSettingsModel,
    EBilanzFilingKind,
    EBilanzFilingModel,
    EBilanzFixedAssetInputModel,
    EBilanzPreparationInputModel,
    EBilanzPreviewModel,
    EBilanzStateModel,
    EBilanzTransmissionStatus } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, FISCAL_YEAR_IDS } from '../fixtures/bookkeeping.fixtures';
import { DEPRECIATION_COLUMN, E_BILANZ_BASE_URL, OFFICE_EQUIPMENT_POSITION, TRANSIT_POSITION, XBRL_EXPORTER } from '../fixtures/e-bilanz.fixtures';
import { FakeEBilanzBackendOptions } from '../fixtures/fake-e-bilanz-backend-options.model';
import { FakeEBilanzBackend } from '../fixtures/fake-e-bilanz-backend.model';
import { BookkeepingFile } from './bookkeeping-file.model';
import { provideEBilanzConfig } from './e-bilanz-config.provider';
import { EBilanzService } from './e-bilanz.service';
import { FiscalYearFilingResolver } from './fiscal-year-filing-resolver.model';
import { FISCAL_YEAR_FILING_RESOLVER, provideFiscalYearFilingResolver } from './fiscal-year-filing-resolver.provider';

const FISCAL_YEAR_URL: string = `${E_BILANZ_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}`;
const FIGURES: EBilanzFixedAssetInputModel[] = [{ position: OFFICE_EQUIPMENT_POSITION, values: [{ column: DEPRECIATION_COLUMN, amount: '200.00' }] }];
const INPUT: EBilanzPreparationInputModel = { accountingStandard: EBilanzAccountingStandard.UNIFIED, fixedAssets: FIGURES };
// the default duration of a transmission of the fake
const TRANSMISSION_DURATION_IN_MS: number = 3000;

let backend: FakeEBilanzBackend;

function setup(options: FakeEBilanzBackendOptions = {}): EBilanzService {
    backend = new FakeEBilanzBackend(options);
    TestBed.configureTestingModule({ providers: BookkeepingTestingUtilities.getEBilanzProviders(backend) });
    return TestBed.inject(EBilanzService);
}

// the method and the url of the last request the fake answered, with its query.
function getLastRoute(): string {
    const request: HttpRequest<unknown> | undefined = backend.requests.at(-1);
    return request == undefined ? '' : `${request.method} ${request.urlWithParams}`;
}

// the part of the multipart body of the last request the fake answered.
function findPart(name: string): FormDataEntryValue | null | undefined {
    const body: unknown = backend.requests.at(-1)?.body;
    return body instanceof FormData ? body.get(name) : undefined;
}

// the api sends in the background, and the fake records the result after a few seconds.
function useFakeTimers(): void {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
}

describe('EBilanzService', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    test('loads the E-Bilanz of a fiscal year from its url below the fiscal years', async () => {
        const service: EBilanzService = setup();

        const state: EBilanzStateModel = await service.resolveState(FISCAL_YEAR_IDS.year2025);

        expect(getLastRoute()).toBe(`GET ${FISCAL_YEAR_URL}`);
        // eslint-disable-next-line unicorn/no-null -- the api answers null for an E-Bilanz that was never prepared
        expect(state).toMatchObject({ fiscalYearId: FISCAL_YEAR_IDS.year2025, preparationId: null, filed: false, exporters: [XBRL_EXPORTER] });
    });

    test('previews the E-Bilanz with the input it is given, and answers what it still needs', async () => {
        const service: EBilanzService = setup();

        const preview: EBilanzPreviewModel = await service.resolvePreview(FISCAL_YEAR_IDS.year2025, { accountingStandard: EBilanzAccountingStandard.UNIFIED });

        expect(getLastRoute()).toBe(`POST ${FISCAL_YEAR_URL}/preview`);
        expect(backend.requests.at(-1)?.body).toEqual({ accountingStandard: EBilanzAccountingStandard.UNIFIED });
        expect(preview.content).not.toBeNull();
        // money in transit isn't mapped and the figures of the fixed assets are missing
        expect(preview.findings.length).toBeGreaterThan(0);
    });

    test('rejects a preview of an open fiscal year with the error of the api', async () => {
        const service: EBilanzService = setup();

        await expect(service.resolvePreview(FISCAL_YEAR_IDS.year2026, INPUT)).rejects.toMatchObject({
            status: 409,
            error: { message: 'The E-Bilanz states a closed fiscal year: close the fiscal year first.' }
        });
    });

    test('maps money in transit to a position of its own, then prepares the E-Bilanz with the figures', async () => {
        const service: EBilanzService = setup();
        await expect(service.prepare(FISCAL_YEAR_IDS.year2025, INPUT)).rejects.toBeInstanceOf(HttpErrorResponse);

        const mapping: EBilanzAccountMappingModel = await service.updateAccountMapping(ACCOUNT_IDS.transit, { position: TRANSIT_POSITION });
        expect(getLastRoute()).toBe(`PUT ${E_BILANZ_BASE_URL}/account-mappings/${ACCOUNT_IDS.transit}`);
        // eslint-disable-next-line unicorn/no-null -- the api answers null for a mapping without a credit position
        expect(mapping).toMatchObject({ accountId: ACCOUNT_IDS.transit, position: TRANSIT_POSITION, creditPosition: null });

        const preparation: EBilanzFilingModel = await service.prepare(FISCAL_YEAR_IDS.year2025, INPUT);
        expect(getLastRoute()).toBe(`POST ${FISCAL_YEAR_URL}/preparation`);
        expect(backend.requests.at(-1)?.body).toEqual(INPUT);
        expect(preparation).toMatchObject({ fiscalYearId: FISCAL_YEAR_IDS.year2025, kind: EBilanzFilingKind.PREPARED });
        expect((await service.resolveState(FISCAL_YEAR_IDS.year2025)).preparationId).toBe(preparation.id);
    });

    test('loads, changes and removes the mappings of the accounts', async () => {
        const service: EBilanzService = setup();
        expect(await service.resolveAccountMappings()).toEqual([]);
        expect(getLastRoute()).toBe(`GET ${E_BILANZ_BASE_URL}/account-mappings`);

        const mapping: EBilanzAccountMappingModel = await service.updateAccountMapping(ACCOUNT_IDS.transit, { position: TRANSIT_POSITION });
        expect(await service.resolveAccountMappings()).toEqual([mapping]);

        await service.deleteAccountMapping(ACCOUNT_IDS.transit);
        expect(getLastRoute()).toBe(`DELETE ${E_BILANZ_BASE_URL}/account-mappings/${ACCOUNT_IDS.transit}`);
        expect(await service.resolveAccountMappings()).toEqual([]);
    });

    test('rejects a mapping without a position with the error of the api', async () => {
        const service: EBilanzService = setup();

        await expect(service.updateAccountMapping(ACCOUNT_IDS.transit, { position: '' }))
            .rejects.toMatchObject({ status: 400, error: { message: 'position is required' } });
    });

    test('loads the export of an exporter as a file, with the name the api gives it', async () => {
        const service: EBilanzService = setup({ stage: 'prepared' });

        const file: BookkeepingFile = await service.resolveExport(FISCAL_YEAR_IDS.year2025, XBRL_EXPORTER);

        expect(getLastRoute()).toBe(`GET ${FISCAL_YEAR_URL}/export?exporter=xbrl`);
        expect(file.name).toBe('e-bilanz-2025-01-01-2025-12-31.xbrl');
        expect([file.content.type, await file.content.text()]).toEqual(['application/xml', '<xbrli:xbrl/>']);
    });

    test('names an export without a name of the api after the file extension of its exporter', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                HttpTestingUtilities.provideAnswers({ [`GET ${FISCAL_YEAR_URL}/export`]: { status: 200, body: new Blob(['<xbrli:xbrl/>']) } }),
                provideEBilanzConfig({ baseUrl: E_BILANZ_BASE_URL })
            ]
        });

        const file: BookkeepingFile = await TestBed.inject(EBilanzService).resolveExport(FISCAL_YEAR_IDS.year2025, XBRL_EXPORTER);

        expect(file.name).toBe('e-bilanz.xbrl');
    });

    test('rejects an export of an E-Bilanz not prepared with the error of the api', async () => {
        const service: EBilanzService = setup();

        await expect(service.resolveExport(FISCAL_YEAR_IDS.year2025, XBRL_EXPORTER)).rejects.toMatchObject({
            status: 409,
            error: { message: 'The E-Bilanz of the fiscal year needs to be prepared first.' }
        });
    });

    test('starts a test, answers the record it started with, and the state has its result once it was sent', async () => {
        useFakeTimers();
        const service: EBilanzService = setup({ stage: 'prepared', transmitter: 'configured' });

        const started: EBilanzFilingModel = await service.transmitTest(FISCAL_YEAR_IDS.year2025);

        expect(getLastRoute()).toBe(`POST ${FISCAL_YEAR_URL}/test-transmission`);
        expect(backend.requests.at(-1)?.body).toEqual({});
        expect(started).toMatchObject({ kind: EBilanzFilingKind.TEST_TRANSMISSION, status: EBilanzTransmissionStatus.TRANSMITTING });
        expect((await service.resolveState(FISCAL_YEAR_IDS.year2025)).transmissions)
            .toMatchObject([{ id: started.id, test: true, status: EBilanzTransmissionStatus.TRANSMITTING }]);

        await vi.advanceTimersByTimeAsync(TRANSMISSION_DURATION_IN_MS);

        expect((await service.resolveState(FISCAL_YEAR_IDS.year2025)).transmissions)
            .toMatchObject([{ id: started.id, test: true, status: EBilanzTransmissionStatus.ACCEPTED }]);
    });

    test('rejects a test without a transmitter with the error of the api', async () => {
        const service: EBilanzService = setup({ stage: 'prepared' });

        await expect(service.transmitTest(FISCAL_YEAR_IDS.year2025)).rejects.toMatchObject({
            status: 409,
            error: { message: expect.stringContaining('No transmitter is registered') as string }
        });
    });

    test('sends an E-Bilanz tested for real, which is filed once it was accepted', async () => {
        useFakeTimers();
        const service: EBilanzService = setup({ stage: 'tested', transmitter: 'configured' });

        const started: EBilanzFilingModel = await service.transmit(FISCAL_YEAR_IDS.year2025);

        expect(getLastRoute()).toBe(`POST ${FISCAL_YEAR_URL}/transmission`);
        expect(backend.requests.at(-1)?.body).toEqual({});
        expect(started).toMatchObject({ kind: EBilanzFilingKind.TRANSMISSION, status: EBilanzTransmissionStatus.TRANSMITTING });
        expect(await service.resolveFiled(FISCAL_YEAR_IDS.year2025)).toBe(false);

        await vi.advanceTimersByTimeAsync(TRANSMISSION_DURATION_IN_MS);

        expect(await service.resolveFiled(FISCAL_YEAR_IDS.year2025)).toBe(true);
    });

    test('rejects sending for real before a test was accepted with the error of the api', async () => {
        const service: EBilanzService = setup({ stage: 'prepared', transmitter: 'configured' });

        await expect(service.transmit(FISCAL_YEAR_IDS.year2025)).rejects.toMatchObject({
            status: 409,
            error: { message: 'The E-Bilanz needs to be sent as a test and accepted before it is sent for real.' }
        });
    });

    test('records a transmission whose result is not known as not received, so it can be sent again', async () => {
        const service: EBilanzService = setup({ stage: 'unknown', transmitter: 'configured' });
        const unknown: string | undefined = (await service.resolveState(FISCAL_YEAR_IDS.year2025)).transmissions
            .find(transmission => transmission.status === EBilanzTransmissionStatus.UNKNOWN)?.id;

        const records: EBilanzFilingModel[] = await service.recordNotReceived(FISCAL_YEAR_IDS.year2025);

        expect(getLastRoute()).toBe(`POST ${FISCAL_YEAR_URL}/transmission-not-received`);
        expect(backend.requests.at(-1)?.body).toEqual({});
        expect(records).toMatchObject([{ transmissionId: unknown, status: EBilanzTransmissionStatus.NOT_RECEIVED, mayHaveBeenSent: false }]);
        expect((await service.resolveState(FISCAL_YEAR_IDS.year2025)).transmissions.find(transmission => transmission.id === unknown)?.status)
            .toBe(EBilanzTransmissionStatus.NOT_RECEIVED);
    });

    test('rejects recording a transmission as not received without such a transmission with the error of the api', async () => {
        const service: EBilanzService = setup({ stage: 'tested', transmitter: 'configured' });

        await expect(service.recordNotReceived(FISCAL_YEAR_IDS.year2025)).rejects.toMatchObject({
            status: 409,
            error: { message: 'The fiscal year has no transmission of the E-Bilanz whose result is not known.' }
        });
    });

    test('resolves whether the E-Bilanz is filed from its state, as the FiscalYearFilingResolver provided with it', async () => {
        backend = new FakeEBilanzBackend({ stage: 'transmitted' });
        TestBed.configureTestingModule({
            providers: [...BookkeepingTestingUtilities.getEBilanzProviders(backend), provideFiscalYearFilingResolver(EBilanzService)]
        });
        const resolver: FiscalYearFilingResolver | undefined = TestBed.inject(FISCAL_YEAR_FILING_RESOLVER);

        expect(resolver).toBe(TestBed.inject(EBilanzService));
        expect(await resolver?.resolveFiled(FISCAL_YEAR_IDS.year2025)).toBe(true);
        expect(getLastRoute()).toBe(`GET ${FISCAL_YEAR_URL}`);
    });

    test('resolves an E-Bilanz only prepared as not filed, and rejects for a fiscal year the api doesn\'t have', async () => {
        const service: EBilanzService = setup({ stage: 'prepared' });

        expect(await service.resolveFiled(FISCAL_YEAR_IDS.year2025)).toBe(false);
        await expect(service.resolveFiled('unknown')).rejects.toMatchObject({ status: 404 });
    });

    test('records the E-Bilanz as filed by hand with its protocol, and loads the protocol from the url of the record', async () => {
        const service: EBilanzService = setup({ stage: 'prepared' });
        const protocol: File = new File(['%PDF-1.7'], 'elster-protocol.pdf', { type: 'application/pdf' });

        const filing: EBilanzFilingModel = await service.recordManualFiling(
            FISCAL_YEAR_IDS.year2025,
            protocol,
            new Date('2026-03-15T00:00:00.000Z')
        );

        expect(getLastRoute()).toBe(`POST ${FISCAL_YEAR_URL}/manual-filing`);
        const part: FormDataEntryValue | null | undefined = findPart('protocol');
        expect(part instanceof File ? part.name : part).toBe('elster-protocol.pdf');
        expect(findPart('filedAt')).toBe('2026-03-15');
        expect(filing).toMatchObject({
            kind: EBilanzFilingKind.MANUAL_FILING,
            protocol: { name: 'elster-protocol.pdf' },
            filedAt: '2026-03-15T00:00:00.000Z'
        });
        expect(await service.resolveFiled(FISCAL_YEAR_IDS.year2025)).toBe(true);

        if (filing.protocol == undefined) {
            throw new Error('The filing has no protocol.');
        }
        const file: BookkeepingFile = await service.resolveProtocol(filing.protocol);
        expect(getLastRoute()).toBe(`GET ${E_BILANZ_BASE_URL}/${filing.id}/files/protocol`);
        expect([file.name, await file.content.text()]).toEqual(['elster-protocol.pdf', '%PDF-1.7']);
    });

    test('rejects a filing by hand of an E-Bilanz not prepared with the error of the api', async () => {
        const service: EBilanzService = setup();

        await expect(service.recordManualFiling(
            FISCAL_YEAR_IDS.year2025,
            new File(['%PDF-1.7'], 'protocol.pdf'),
            new Date('2026-03-15T00:00:00.000Z')
        ))
            .rejects.toMatchObject({ status: 409, error: { message: 'The E-Bilanz of the fiscal year needs to be prepared first.' } });
    });

    test('says that a protocol without a url can\'t be loaded, and sends nothing', async () => {
        const service: EBilanzService = setup();

        await expect(service.resolveProtocol({ name: 'protocol.pdf', mimeType: 'application/pdf', size: 8 }))
            .rejects.toThrow('The protocol protocol.pdf has no url it downloads from.');
        expect(backend.requests).toEqual([]);
    });

    test('loads the settings of the certificate, and uploads the certificate with its PIN as a multipart body', async () => {
        const service: EBilanzService = setup({ transmitter: 'no-certificate' });
        // eslint-disable-next-line unicorn/no-null -- the api answers null while no certificate is uploaded
        expect(await service.resolveCertificateSettings()).toEqual({ certificateFile: null, certificateUploadedAt: null, certificateUploadedBy: null });
        expect(getLastRoute()).toBe(`GET ${E_BILANZ_BASE_URL}/settings`);

        const settings: EBilanzCertificateSettingsModel = await service.updateCertificate(new File(['pfx'], 'company.pfx'), '123456');

        expect(getLastRoute()).toBe(`PUT ${E_BILANZ_BASE_URL}/settings/certificate`);
        const certificate: FormDataEntryValue | null | undefined = findPart('certificate');
        expect([certificate instanceof File ? certificate.name : certificate, findPart('pin')]).toEqual(['company.pfx', '123456']);
        expect(settings.certificateUploadedAt).not.toBeNull();
        expect(await service.resolveCertificateSettings()).toEqual(settings);
    });

    test('rejects a certificate with a PIN too short with the error of the api', async () => {
        const service: EBilanzService = setup({ transmitter: 'no-certificate' });

        await expect(service.updateCertificate(new File(['pfx'], 'company.pfx'), '123')).rejects.toMatchObject({ status: 400 });
    });

    test('sends to the paths of the config, and encodes the ids in them', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                HttpTestingUtilities.provideAnswers({
                    'POST /api/elster/jahre/2025%2F1/vorschau': { status: 200, body: { findings: [] } },
                    'DELETE /api/elster/zuordnungen/1200%2F1': { status: 204 }
                }),
                provideEBilanzConfig({ baseUrl: '/api/elster', paths: { fiscalYears: 'jahre', preview: 'vorschau', accountMappings: 'zuordnungen' } })
            ]
        });
        const service: EBilanzService = TestBed.inject(EBilanzService);

        await expect(service.resolvePreview('2025/1', INPUT)).resolves.toEqual({ findings: [] });
        await expect(service.deleteAccountMapping('1200/1')).resolves.toBeUndefined();
    });

    test('says what is missing without the baseUrl', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), HttpTestingUtilities.provideAnswers({})] });

        await expect(TestBed.inject(EBilanzService).resolveState(FISCAL_YEAR_IDS.year2025)).rejects.toThrow('provideEBilanzConfig({ baseUrl })');
    });
});