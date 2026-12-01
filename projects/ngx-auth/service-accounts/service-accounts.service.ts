import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CreatedServiceAccountApiKeyModel, McpToolSummaryModel, NewServiceAccountApiKeyModel, NewServiceAccountModel, ServiceAccountModel, ServiceAccountRolesModel } from 'zibri-contract';

import { ServiceAccountsConfig } from './service-accounts-config.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';

/**
 * Sends the requests of the routes of the service accounts at the baseUrl of provideServiceAccountsConfig: `GET /` for
 * the service accounts, `POST /` to create one, `PUT /:serviceAccountId/roles` to set its roles,
 * `POST /:serviceAccountId/api-keys` to create a key, `DELETE /:serviceAccountId/api-keys/:apiKeyId` to revoke one and
 * `DELETE /:serviceAccountId` to delete a service account, and `GET /:serviceAccountId` at the mcpToolsBaseUrl for the
 * MCP tools of one. It answers the models of zibri-contract, and the secret of a key only when it was just created. It
 * needs HttpClient, from provideHttpClient, with the interceptor of provideAuth, which sends the login and the tenant
 * the user acts in.
 */
@Service()
export class ServiceAccountsService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: ServiceAccountsConfig = inject(SERVICE_ACCOUNTS_CONFIG);

    /**
     * Loads the service accounts, with their roles in the tenant the user acts in and their keys.
     * @returns The service accounts, by name.
     */
    async resolveServiceAccounts(): Promise<ServiceAccountModel[]> {
        return await firstValueFrom(this.http.get<ServiceAccountModel[]>(this.resolveUrl()));
    }

    /**
     * Creates a service account. Rejects with the error of the request when the api refuses it, like with 403 for a role
     * the user may not hand out or 409 for a name that is taken.
     * @param serviceAccount - Its name and its roles.
     * @returns The service account created.
     */
    async createServiceAccount(serviceAccount: NewServiceAccountModel): Promise<ServiceAccountModel> {
        return await firstValueFrom(this.http.post<ServiceAccountModel>(this.resolveUrl(), serviceAccount));
    }

    /**
     * Sets the roles of a service account. Rejects with 403 for a role the user may not hand out or take.
     * @param serviceAccountId - Its id.
     * @param roles - The roles it holds from now on.
     * @returns The service account with its roles.
     */
    async updateRoles(serviceAccountId: string, roles: ServiceAccountRolesModel): Promise<ServiceAccountModel> {
        return await firstValueFrom(this.http.put<ServiceAccountModel>(this.resolveUrl(serviceAccountId, 'roles'), roles));
    }

    /**
     * Creates an API key of a service account. The api asks for a second factor or a recent login first, which the
     * interceptor of provideAuth asks the user for.
     * @param serviceAccountId - The id of the service account.
     * @param apiKey - What the key may do, where and until when.
     * @returns The key as it is stored, and the key itself, which no request answers again.
     */
    async createApiKey(serviceAccountId: string, apiKey: NewServiceAccountApiKeyModel): Promise<CreatedServiceAccountApiKeyModel> {
        return await firstValueFrom(
            this.http.post<CreatedServiceAccountApiKeyModel>(this.resolveUrl(serviceAccountId, 'api-keys'), apiKey)
        );
    }

    /**
     * Revokes an API key of a service account.
     * @param serviceAccountId - The id of the service account.
     * @param apiKeyId - The id of the key.
     */
    async revokeApiKey(serviceAccountId: string, apiKeyId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(serviceAccountId, 'api-keys', apiKeyId)));
    }

    /**
     * Deletes a service account, whose keys the api revokes with it.
     * @param serviceAccountId - Its id.
     */
    async deleteServiceAccount(serviceAccountId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(serviceAccountId)));
    }

    /**
     * Loads the MCP tools the roles of a service account open in the tenant the user acts in.
     * @param serviceAccountId - Its id.
     * @returns The tools.
     */
    async resolveMcpTools(serviceAccountId: string): Promise<McpToolSummaryModel[]> {
        const base: string | undefined = this.config.mcpToolsBaseUrl;
        if (base == undefined) {
            throw new Error('The ServiceAccountsService needs the url of the route of the MCP tools of your api. '
                + 'Add provideServiceAccountsConfig({ mcpToolsBaseUrl }) to the providers of your app.');
        }
        return await firstValueFrom(this.http.get<McpToolSummaryModel[]>(`${base}/${encodeURIComponent(serviceAccountId)}`));
    }

    private resolveUrl(...segments: string[]): string {
        const base: string | undefined = this.config.baseUrl;
        if (base == undefined) {
            throw new Error('The ServiceAccountsService needs the url of the routes of the service accounts of your api. '
                + 'Add provideServiceAccountsConfig({ baseUrl }) to the providers of your app.');
        }
        return [base, ...segments.map(segment => encodeURIComponent(segment))].join('/');
    }
}