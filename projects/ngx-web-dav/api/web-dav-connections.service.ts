import { HttpClient } from '@angular/common/http';
import { inject, Service, Signal, signal, WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NewTenantWebDavConnectionModel, TenantWebDavConnectionChangeModel, TenantWebDavConnectionModel } from 'zibri-contract';

import { WebDavConfig } from './web-dav-config.model';
import { WEB_DAV_CONFIG } from './web-dav-config.provider';

/**
 * Sends the requests of the WebDAV connection routes at the baseUrl of provideWebDavConfig: `GET /` for the
 * connections of the tenant, `POST /` to add one, `PATCH /:connectionId` to change one and `DELETE /:connectionId` to
 * delete one. It answers the models of zibri-contract, never with a password. It needs HttpClient, from
 * provideHttpClient.
 */
@Service()
export class WebDavConnectionsService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: WebDavConfig = inject(WEB_DAV_CONFIG);

    private readonly revisionSignal: WritableSignal<number> = signal(0);

    /**
     * Counts the connections this service added, changed and deleted. Read it in the params of a resource of
     * connections, like a select of them, which then loads again after every change of the app.
     */
    readonly revision: Signal<number> = this.revisionSignal.asReadonly();

    /**
     * Loads the connections of the tenant.
     * @returns The connections, by name.
     */
    async resolveConnections(): Promise<TenantWebDavConnectionModel[]> {
        return await firstValueFrom(this.http.get<TenantWebDavConnectionModel[]>(this.resolveUrl()));
    }

    /**
     * Adds a connection, which the api adds once it reached the folder with it. Rejects with the error of the request
     * when the api refuses it, like with 400 for a password the server refused or 409 for a name that is taken.
     * @param connection - The connection, with its password.
     * @returns The connection added, without its password.
     */
    async createConnection(connection: NewTenantWebDavConnectionModel): Promise<TenantWebDavConnectionModel> {
        return this.counted(await firstValueFrom(this.http.post<TenantWebDavConnectionModel>(this.resolveUrl(), connection)));
    }

    /**
     * Changes a connection. A changed kind, url, username or password is tested by the api first, which rejects with 400
     * when the server refuses it.
     * @param connectionId - Its id.
     * @param change - What changes, each value left out stays.
     * @returns The connection changed, without its password.
     */
    async updateConnection(connectionId: string, change: TenantWebDavConnectionChangeModel): Promise<TenantWebDavConnectionModel> {
        return this.counted(await firstValueFrom(this.http.patch<TenantWebDavConnectionModel>(this.resolveUrl(connectionId), change)));
    }

    /**
     * Deletes a connection. Rejects with 409 while something uses it, whose error names each use in its paragraphs.
     * @param connectionId - Its id.
     */
    async deleteConnection(connectionId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(connectionId)));
        this.revisionSignal.update(revision => revision + 1);
    }

    /**
     * Resolves the url of the WebDAV connection routes, the baseUrl of provideWebDavConfig.
     * @returns The url.
     * @throws {Error} When provideWebDavConfig has no baseUrl.
     */
    resolveConnectionsUrl(): string {
        const base: string | undefined = this.config.baseUrl;
        if (base == undefined) {
            throw new Error('The WebDavConnectionsService needs the url of the WebDAV connection routes of your api. '
                + 'Add provideWebDavConfig({ baseUrl }) to the providers of your app.');
        }
        return base;
    }

    private counted(connection: TenantWebDavConnectionModel): TenantWebDavConnectionModel {
        this.revisionSignal.update(revision => revision + 1);
        return connection;
    }

    private resolveUrl(connectionId?: string): string {
        const base: string = this.resolveConnectionsUrl();
        return connectionId == undefined ? base : `${base}/${encodeURIComponent(connectionId)}`;
    }
}