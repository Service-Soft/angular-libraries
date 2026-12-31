import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EBilanzAccountMappingChangeModel,
    EBilanzAccountMappingModel,
    EBilanzCertificateSettingsModel,
    EBilanzExporterModel,
    EBilanzFilingModel,
    EBilanzPreparationInputModel,
    EBilanzPreviewModel,
    EBilanzStateModel,
    FileReference } from 'zibri-contract';

import { BookkeepingDayUtilities } from './bookkeeping-day.utilities';
import { BookkeepingFile } from './bookkeeping-file.model';
import { BookkeepingFileUtilities } from './bookkeeping-file.utilities';
import { EBilanzConfig } from './e-bilanz-config.model';
import { E_BILANZ_CONFIG } from './e-bilanz-config.provider';
import { FiscalYearFilingResolver } from './fiscal-year-filing-resolver.model';

/**
 * Sends the requests of the E-Bilanz routes at the baseUrl of provideEBilanzConfig, like
 * `GET /fiscal-years/:id` for the E-Bilanz of a fiscal year, `POST /fiscal-years/:id/preparation` to prepare it and
 * `POST /fiscal-years/:id/transmission` to send it. Each request is one the user asked for: nothing here sends by
 * itself. It answers the models of zibri-contract, with their dates as the strings of json the models declare, and the
 * exports and protocols as files to save. It needs HttpClient, from provideHttpClient.
 *
 * It is a FiscalYearFilingResolver as well: `provideFiscalYearFilingResolver(EBilanzService)` lets the dialog that
 * reopens a fiscal year know whether its E-Bilanz is filed.
 */
@Service()
export class EBilanzService implements FiscalYearFilingResolver {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: EBilanzConfig = inject(E_BILANZ_CONFIG);

    /**
     * Loads the E-Bilanz of a fiscal year.
     * @param fiscalYearId - The id of the fiscal year.
     * @returns Its latest preparation, what it needs now, its records, its deadline, and how it can be filed.
     */
    async resolveState(fiscalYearId: string): Promise<EBilanzStateModel> {
        return await firstValueFrom(this.http.get<EBilanzStateModel>(this.resolveFiscalYearUrl(fiscalYearId)));
    }

    /**
     * Loads the E-Bilanz of a closed fiscal year as the books state it, keeping nothing. Rejects with the error of the
     * request when the api refuses it, like for an open fiscal year.
     * @param fiscalYearId - The id of the fiscal year.
     * @param input - Which balance sheet it states, and the figures of the statement of changes in fixed assets the books
     * don't hold.
     * @returns The content, and what it needs before it can be prepared.
     */
    async resolvePreview(fiscalYearId: string, input: EBilanzPreparationInputModel): Promise<EBilanzPreviewModel> {
        const url: string = this.resolveFiscalYearUrl(fiscalYearId, this.config.paths.preview);
        return await firstValueFrom(this.http.post<EBilanzPreviewModel>(url, input));
    }

    /**
     * Prepares the E-Bilanz of a closed fiscal year: archives it as a record, which an export and a transmission send.
     * Rejects with the error of the request when the api refuses it, like while it needs something.
     * @param fiscalYearId - The id of the fiscal year.
     * @param input - What the preview took.
     * @returns The record of the preparation.
     */
    async prepare(fiscalYearId: string, input: EBilanzPreparationInputModel): Promise<EBilanzFilingModel> {
        const url: string = this.resolveFiscalYearUrl(fiscalYearId, this.config.paths.preparation);
        return await firstValueFrom(this.http.post<EBilanzFilingModel>(url, input));
    }

    /**
     * Loads the latest preparation as the file of an exporter, to file it by hand. Rejects with the error of the request
     * when the api refuses it, like while the books state it otherwise than it was prepared.
     * @param fiscalYearId - The id of the fiscal year.
     * @param exporter - The exporter, one of the state.
     * @returns The file, with the name the api gives it.
     */
    async resolveExport(fiscalYearId: string, exporter: EBilanzExporterModel): Promise<BookkeepingFile> {
        const url: string = this.resolveFiscalYearUrl(fiscalYearId, this.config.paths.export);
        return await this.resolveFile(url, { exporter: exporter.name }, `e-bilanz.${exporter.fileExtension}`);
    }

    /**
     * Starts sending the latest preparation as a test, which the tax administration doesn't keep. The api answers once
     * it started, with `202`, and sends it in the background: its result is in the `transmissions` of the state, which
     * resolveState loads. Rejects with the error of the request when the api refuses it, like without a transmitter.
     * @param fiscalYearId - The id of the fiscal year.
     * @returns The record the test was started with, whose `status` is `transmitting`.
     */
    async transmitTest(fiscalYearId: string): Promise<EBilanzFilingModel> {
        const url: string = this.resolveFiscalYearUrl(fiscalYearId, this.config.paths.testTransmission);
        return await firstValueFrom(this.http.post<EBilanzFilingModel>(url, {}));
    }

    /**
     * Starts sending the latest preparation to the tax administration for real. The api asks for a second factor, which
     * the interceptor of the app's auth, like the one of @service-soft/ngx-auth, asks the user for. It answers once it
     * started, with `202`, and sends it in the background, like transmitTest. Rejects with the error of the request when
     * the api refuses it, like until a test of the same content was accepted.
     * @param fiscalYearId - The id of the fiscal year.
     * @returns The record the transmission was started with, whose `status` is `transmitting`.
     */
    async transmit(fiscalYearId: string): Promise<EBilanzFilingModel> {
        const url: string = this.resolveFiscalYearUrl(fiscalYearId, this.config.paths.transmission);
        return await firstValueFrom(this.http.post<EBilanzFilingModel>(url, {}));
    }

    /**
     * Confirms that each transmission whose result is not known didn't reach the tax administration, after the user
     * checked that in ELSTER: each one is recorded as `not-received`, and one of its kind can be sent again. The api
     * asks for a second factor like for transmit. Rejects with the error of the request when the api refuses it, like
     * without such a transmission.
     * @param fiscalYearId - The id of the fiscal year.
     * @returns The records written, one for each such transmission.
     */
    async recordNotReceived(fiscalYearId: string): Promise<EBilanzFilingModel[]> {
        const url: string = this.resolveFiscalYearUrl(fiscalYearId, this.config.paths.transmissionNotReceived);
        return await firstValueFrom(this.http.post<EBilanzFilingModel[]>(url, {}));
    }

    /**
     * Resolves whether the E-Bilanz of a fiscal year is filed: transmitted and accepted, or filed by hand. It makes the
     * service a FiscalYearFilingResolver, which the dialog that reopens a fiscal year asks.
     * @param fiscalYearId - The id of the fiscal year.
     * @returns Whether it is filed.
     */
    async resolveFiled(fiscalYearId: string): Promise<boolean> {
        return (await this.resolveState(fiscalYearId)).filed;
    }

    /**
     * Records the latest preparation as filed by hand on a day, sent as the parts `protocol` and `filedAt` of a multipart
     * body. Rejects with the error of the request when the api refuses it, like once it is filed, or for a day not after
     * the end of the fiscal year or after today.
     * @param fiscalYearId - The id of the fiscal year.
     * @param protocol - The transmission protocol of the program it was filed with.
     * @param filedOn - The day it was filed, like the day ELSTER received it as the protocol says, at midnight UTC.
     * @returns The record of the filing, whose `filedAt` is that day.
     */
    async recordManualFiling(fiscalYearId: string, protocol: File, filedOn: Date): Promise<EBilanzFilingModel> {
        const body: FormData = new FormData();
        body.append('protocol', protocol, protocol.name);
        body.append('filedAt', BookkeepingDayUtilities.getQueryValue(filedOn));
        const url: string = this.resolveFiscalYearUrl(fiscalYearId, this.config.paths.manualFiling);
        return await firstValueFrom(this.http.post<EBilanzFilingModel>(url, body));
    }

    /**
     * Records the E-Bilanz of a closed fiscal year as filed elsewhere, like with another program before the books were
     * kept here, which needs `apiRecordsFiledElsewhere`. Rejects with the error of the request when the api refuses it,
     * like once the E-Bilanz has records.
     * @param fiscalYearId - The id of the fiscal year.
     * @returns The record.
     */
    async recordFiledElsewhere(fiscalYearId: string): Promise<EBilanzFilingModel> {
        const url: string = this.resolveFiscalYearUrl(fiscalYearId, this.config.paths.filedElsewhere);
        return await firstValueFrom(this.http.post<EBilanzFilingModel>(url, {}));
    }

    /**
     * Loads the protocol of a record.
     * @param protocol - The protocol, as the record names it, with the url it downloads from.
     * @returns The protocol, with its name.
     */
    async resolveProtocol(protocol: FileReference): Promise<BookkeepingFile> {
        if (protocol.url == undefined) {
            throw new Error(`The protocol ${protocol.name} has no url it downloads from.`);
        }
        return await this.resolveFile(protocol.url, {}, protocol.name);
    }

    /**
     * Loads whether the ELSTER certificate is uploaded.
     * @returns When it was uploaded, never the certificate or its PIN.
     */
    async resolveCertificateSettings(): Promise<EBilanzCertificateSettingsModel> {
        return await firstValueFrom(this.http.get<EBilanzCertificateSettingsModel>(this.resolveUrl(this.config.paths.settings)));
    }

    /**
     * Replaces the ELSTER certificate and its PIN, sent as the parts `certificate` and `pin` of a multipart body, or
     * only the PIN of the one uploaded without a certificate. The api refuses a PIN that doesn't open the certificate.
     * @param certificate - The .pfx file of Mein ELSTER, or undefined to keep the one uploaded.
     * @param pin - Its PIN, which the api stores encrypted and never answers.
     * @returns When it was uploaded.
     */
    async updateCertificate(certificate: File | undefined, pin: string): Promise<EBilanzCertificateSettingsModel> {
        const body: FormData = new FormData();
        if (certificate != undefined) {
            body.append('certificate', certificate, certificate.name);
        }
        body.append('pin', pin);
        return await firstValueFrom(this.http.put<EBilanzCertificateSettingsModel>(this.resolveUrl(this.config.paths.certificate), body));
    }

    /**
     * Loads the accounts mapped to a position of their own.
     * @returns Every mapping.
     */
    async resolveAccountMappings(): Promise<EBilanzAccountMappingModel[]> {
        return await firstValueFrom(this.http.get<EBilanzAccountMappingModel[]>(this.resolveUrl(this.config.paths.accountMappings)));
    }

    /**
     * Maps an account to a position of its own. Rejects with the error of the request when the api refuses it.
     * @param accountId - The id of the account.
     * @param change - The position, and the one of a credit balance.
     * @returns The mapping.
     */
    async updateAccountMapping(accountId: string, change: EBilanzAccountMappingChangeModel): Promise<EBilanzAccountMappingModel> {
        const url: string = this.resolveUrl(this.config.paths.accountMappings, accountId);
        return await firstValueFrom(this.http.put<EBilanzAccountMappingModel>(url, change));
    }

    /**
     * Removes the mapping of an account, which then reports by its statement position again.
     * @param accountId - The id of the account.
     */
    async deleteAccountMapping(accountId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(this.config.paths.accountMappings, accountId)));
    }

    /**
     * Resolves the url of the account mappings, like the baseUrl of an EntityService of them.
     * @returns The url.
     */
    resolveAccountMappingsUrl(): string {
        return this.resolveUrl(this.config.paths.accountMappings);
    }

    private async resolveFile(url: string, params: Record<string, string>, fallbackName: string): Promise<BookkeepingFile> {
        const response: HttpResponse<Blob> = await firstValueFrom(
            this.http.get(url, { params, responseType: 'blob', observe: 'response' })
        );
        // like the files of the books: a browser hides the header of another origin that didn't expose it.
        const name: string = BookkeepingFileUtilities.findFileName(response.headers.get('content-disposition')) ?? fallbackName;
        return { name, content: response.body ?? new Blob() };
    }

    private resolveFiscalYearUrl(fiscalYearId: string, subPath?: string): string {
        return [
            this.resolveUrl(this.config.paths.fiscalYears, fiscalYearId),
            ...subPath == undefined ? [] : [subPath]
        ].join('/');
    }

    // the paths are the config's as they are, as one holds a slash, 'settings/certificate'. Only ids are encoded.
    private resolveUrl(path: string, id?: string): string {
        if (this.config.baseUrl == undefined) {
            throw new Error('The EBilanzService needs the url of the E-Bilanz routes of your api. '
                + 'Add provideEBilanzConfig({ baseUrl }) to the providers of your app.');
        }
        return [this.config.baseUrl, path, ...id == undefined ? [] : [encodeURIComponent(id)]].join('/');
    }
}