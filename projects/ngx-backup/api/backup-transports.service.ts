import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NewTenantBackupTransportModel, TenantBackupTransportChangeModel, TenantBackupTransportKindModel, TenantBackupTransportModel } from 'zibri-contract';

import { BackupConfig } from './backup-config.model';
import { BACKUP_CONFIG } from './backup-config.provider';

/**
 * Sends the requests of the backup transport routes at the baseUrl of provideBackupConfig: `GET /` for the storage the
 * tenant keeps its backups on, `GET /kinds` for the kinds it may add, `POST /` to add one, `PATCH /:transportId` to
 * change one and `DELETE /:transportId` to remove one. It answers the models of zibri-contract, never with a secret. It
 * needs HttpClient, from provideHttpClient.
 */
@Service()
export class BackupTransportsService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: BackupConfig = inject(BACKUP_CONFIG);

    /**
     * Loads the storage the tenant keeps its backups on.
     * @returns The transports, by name, without their secrets.
     */
    async resolveTransports(): Promise<TenantBackupTransportModel[]> {
        return await firstValueFrom(this.http.get<TenantBackupTransportModel[]>(this.resolveUrl()));
    }

    /**
     * Loads the kinds of storage the tenant may add, like `s3`.
     * @returns The kinds, in the order the api lists them.
     */
    async resolveKinds(): Promise<TenantBackupTransportKindModel[]> {
        return await firstValueFrom(this.http.get<TenantBackupTransportKindModel[]>(`${this.resolveUrl()}/kinds`));
    }

    /**
     * Adds a storage, which the api adds once it wrote a small file to it and deleted it again. Rejects with the error of
     * the request when the api refuses it, like with 400 for a secret the storage refused or 409 for a name that is
     * taken.
     * @param transport - The storage, with its secret.
     * @returns The storage added, without its secret.
     */
    async createTransport(transport: NewTenantBackupTransportModel): Promise<TenantBackupTransportModel> {
        return await firstValueFrom(this.http.post<TenantBackupTransportModel>(this.resolveUrl(), transport));
    }

    /**
     * Changes a storage. Changed settings or a new secret are tested by the api first, which rejects with 400 when the
     * storage refuses them, and with 409 for changed settings while backups are stored on it.
     * @param transportId - Its id.
     * @param change - What changes, each value left out stays.
     * @returns The storage changed, without its secret.
     */
    async updateTransport(transportId: string, change: TenantBackupTransportChangeModel): Promise<TenantBackupTransportModel> {
        return await firstValueFrom(this.http.patch<TenantBackupTransportModel>(this.resolveUrl(transportId), change));
    }

    /**
     * Removes a storage, and leaves what is stored on it there. Rejects with 409 while backups are stored on it, whose
     * error names them.
     * @param transportId - Its id.
     */
    async deleteTransport(transportId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(transportId)));
    }

    private resolveUrl(transportId?: string): string {
        const base: string | undefined = this.config.baseUrl;
        if (base == undefined) {
            throw new Error('The BackupTransportsService needs the url of the backup transport routes of your api. '
                + 'Add provideBackupConfig({ baseUrl }) to the providers of your app.');
        }
        return transportId == undefined ? base : `${base}/${encodeURIComponent(transportId)}`;
    }
}
