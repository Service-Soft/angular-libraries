import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from '@service-soft/ngx-auth/auth';
import { EntityListUtilities, EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { FilterConfig, OrderConfig, PaginationResult, ServiceAccountModel } from 'zibri-contract';

import { ServiceAccount } from './service-account.entity';
import { ServiceAccountsConfig } from './service-accounts-config.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsService } from './service-accounts.service';

/**
 * Reads and writes the service accounts for ngx-entity, through the ServiceAccountsService: all of them at once, which
 * the table pages in the browser. It creates them with their roles, changes only their roles, and deletes them, which
 * revokes their keys. Their roles in the tenant the user acts in are undefined while the view offers none, and stay
 * as they are when the roles change.
 */
@Injectable({ providedIn: 'root' })
export class ServiceAccountEntityService extends EntityService<ServiceAccount, FilterConfig<ServiceAccount>, OrderConfig<ServiceAccount>> {
    private readonly serviceAccountsService: ServiceAccountsService = inject(ServiceAccountsService);

    private readonly authService: AuthService = inject<AuthService>(AuthService);

    private readonly config: ServiceAccountsConfig = inject(SERVICE_ACCOUNTS_CONFIG);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof ServiceAccount = ServiceAccount;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.config.baseUrl ?? '';

    // all of them at once
    override readonly paged: boolean = false;

    // by name, the order of the api
    override readonly order: false = false;

    // the service accounts as the api last answered them, whose roles in the tenant stay when the view offers none
    private models: Map<string, ServiceAccountModel> = new Map();

    override async resolvePage(
        query: EntityPageQuery<ServiceAccount, FilterConfig<ServiceAccount>, OrderConfig<ServiceAccount>>
    ): Promise<PaginationResult<ServiceAccount>> {
        const models: ServiceAccountModel[] = await this.resolveModels();
        return EntityListUtilities.resolvePage(models.map(model => this.resolveServiceAccount(model)), query, undefined);
    }

    /**
     * Resolves a service account by its id, from the list, as the api has no route of one.
     * @param id - The id.
     * @returns The service account, as the api has it now.
     */
    override async resolveById(id: string): Promise<ServiceAccount> {
        const model: ServiceAccountModel | undefined = (await this.resolveModels()).find(candidate => candidate.id === id);
        if (model == undefined) {
            // like the answer of a route of one, after it was deleted meanwhile, which the ErrorHandler says as it is
            // eslint-disable-next-line typescript/only-throw-error -- what HttpClient throws for an answer of 404
            throw new HttpErrorResponse({ status: HttpStatusCode.NotFound, url: `${this.baseUrl}/${id}` });
        }
        return this.resolveServiceAccount(model);
    }

    override async create(values: Partial<ServiceAccount>): Promise<ServiceAccount> {
        const created: ServiceAccountModel = await this.serviceAccountsService.createServiceAccount({
            name: values.name?.trim() ?? '',
            roles: values.roles ?? [],
            tenantRoles: values.tenantRoles ?? []
        });
        return this.resolveServiceAccount(created);
    }

    /**
     * Changes the roles of a service account, its only values that change. Roles of the tenant the view doesn't offer
     * stay.
     * @param original - The service account as it was loaded.
     * @param current - The service account with the user's changes.
     * @returns The service account as the api saved it.
     */
    override async update(original: ServiceAccount, current: Partial<ServiceAccount>): Promise<ServiceAccount> {
        const changed: Partial<ServiceAccount> = { ...original, ...current };
        const model: ServiceAccountModel | undefined = this.models.get(original.id);
        const saved: ServiceAccountModel = await this.serviceAccountsService.updateRoles(original.id, {
            roles: changed.roles ?? model?.roles ?? [],
            tenantRoles: changed.tenantRoles ?? model?.tenantRoles ?? []
        });
        return this.resolveServiceAccount(saved);
    }

    override async delete(serviceAccount: ServiceAccount): Promise<void> {
        await this.serviceAccountsService.deleteServiceAccount(serviceAccount.id);
    }

    /**
     * Gets what a service account is called: its name.
     * @param serviceAccount - The service account.
     * @returns The name, empty without one.
     */
    override getLabel(serviceAccount: Partial<ServiceAccount>): string {
        return serviceAccount.name ?? '';
    }

    /**
     * Whether the view offers roles in the tenant: inside of one, in an app that offers some.
     * @returns True when it does.
     */
    offersTenantRoles(): boolean {
        return this.authService.activeTenantId() != undefined && this.config.tenantRoles.length > 0;
    }

    private async resolveModels(): Promise<ServiceAccountModel[]> {
        const models: ServiceAccountModel[] = await this.serviceAccountsService.resolveServiceAccounts();
        this.models = new Map(models.map(model => [model.id, model]));
        return models;
    }

    // the roles the view offers: the platform roles while it has some or the app offers some.
    private resolveServiceAccount(model: ServiceAccountModel): ServiceAccount {
        return {
            id: model.id,
            name: model.name,
            roles: model.roles.length || this.config.roles.length ? model.roles : undefined,
            tenantRoles: this.offersTenantRoles() ? model.tenantRoles : undefined,
            apiKeys: model.apiKeys
        };
    }
}