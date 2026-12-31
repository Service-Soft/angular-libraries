import { inject, Injectable } from '@angular/core';
import { BookkeepingAccountUtilities, BookkeepingService, EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { EntityListUtilities, EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { EBilanzAccountMappingChangeModel, EBilanzAccountMappingModel, FilterConfig, OrderConfig, PaginationResult } from 'zibri-contract';

import { EBilanzAccountMapping } from './e-bilanz-account-mapping.entity';

/**
 * Reads and writes the account mappings of the E-Bilanz of provideEBilanzConfig for ngx-entity, like for its table,
 * through the EBilanzService: all of them at once, by the number of their account, as the books have few. The api maps
 * an account with a PUT at the id of the account, which creates its mapping or changes it, and removes it there.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class EBilanzAccountMappingService extends EntityService<EBilanzAccountMapping> {
    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof EBilanzAccountMapping = EBilanzAccountMapping;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.eBilanzService.resolveAccountMappingsUrl();

    // the api answers every mapping at once
    override readonly paged: boolean = false;

    // by the number of the account, which the api doesn't order by
    override readonly order: false = false;

    override async resolvePage(
        query: EntityPageQuery<EBilanzAccountMapping, FilterConfig<EBilanzAccountMapping>, OrderConfig<EBilanzAccountMapping>>
    ): Promise<PaginationResult<EBilanzAccountMapping>> {
        const [mappings, accounts] = await Promise.all([
            this.eBilanzService.resolveAccountMappings(),
            this.bookkeepingService.resolveAccounts()
        ]);
        const labels: Map<string, string> = new Map(accounts.map(account => [account.id, BookkeepingAccountUtilities.getLabel(account)]));
        const entities: EBilanzAccountMapping[] = mappings
            .map(mapping => this.toEntity(mapping, labels.get(mapping.accountId) ?? mapping.accountId))
            .sort((a, b) => (a.accountLabel ?? '').localeCompare(b.accountLabel ?? '', undefined, { numeric: true }));
        return EntityListUtilities.resolvePage(entities, query, this.filter);
    }

    override async create(values: Partial<EBilanzAccountMapping>): Promise<EBilanzAccountMapping> {
        const accountId: string = values.accountId ?? '';
        const mapping: EBilanzAccountMappingModel = await this.eBilanzService.updateAccountMapping(accountId, this.toChange(values));
        return this.toEntity(mapping, values.accountLabel);
    }

    override async update(original: EBilanzAccountMapping, current: Partial<EBilanzAccountMapping>): Promise<EBilanzAccountMapping> {
        const change: EBilanzAccountMappingChangeModel = this.toChange({ ...original, ...current });
        return this.toEntity(await this.eBilanzService.updateAccountMapping(original.accountId, change), original.accountLabel);
    }

    override async delete(entity: EBilanzAccountMapping): Promise<void> {
        await this.eBilanzService.deleteAccountMapping(entity.accountId);
    }

    /**
     * Gets what a mapping is called: the number and the name of its account.
     * @param mapping - The mapping.
     * @returns The name, empty without its account.
     */
    override getLabel(mapping: Partial<EBilanzAccountMapping>): string {
        return mapping.accountLabel ?? mapping.accountId ?? '';
    }

    private toChange(values: Partial<EBilanzAccountMapping>): EBilanzAccountMappingChangeModel {
        const creditPosition: string = values.creditPosition?.trim() ?? '';
        return {
            position: values.position?.trim() ?? '',
            // eslint-disable-next-line unicorn/no-null -- the api takes null for the position of a credit balance it doesn't have
            creditPosition: creditPosition === '' ? null : creditPosition
        };
    }

    private toEntity(model: EBilanzAccountMappingModel, accountLabel: string | undefined): EBilanzAccountMapping {
        return Object.assign(new EBilanzAccountMapping(), model, { accountLabel });
    }
}