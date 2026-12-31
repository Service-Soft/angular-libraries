import { inject, Injectable } from '@angular/core';
import { BankService } from '@service-soft/ngx-bank/api';
import { EntityClass } from '@service-soft/ngx-entity/entity';
import { EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { BankStatementModel, OrderConfig, PaginationResult } from 'zibri-contract';

import { BankStatement } from './bank-statement.entity';

/**
 * What the statements are filtered by: the account they are of.
 */
export type BankStatementFilter = {
    /**
     * The id of the account.
     */
    accountId: 'equals'
};

const BANK_STATEMENT_FILTER: BankStatementFilter = { accountId: 'equals' };

/**
 * Reads the statements of the bank accounts for the table of ngx-entity through the BankService: a page of them, the
 * latest period first, of every account or of the one the filter names. A statement is imported, never changed.
 * `ngx-bank-statements` provides its own; provide it in the providers of a component of yours to use it there.
 */
@Injectable()
export class BankStatementService extends EntityService<BankStatement, BankStatementFilter> {
    private readonly bankService: BankService = inject(BankService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: EntityClass<BankStatement> = BankStatement;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.bankService.resolveStatementsUrl();

    override readonly filter: BankStatementFilter = BANK_STATEMENT_FILTER;

    // the latest period first, the only order of the api
    override readonly order: false = false;

    override async resolvePage(
        query: EntityPageQuery<BankStatement, BankStatementFilter, OrderConfig<BankStatement>>
    ): Promise<PaginationResult<BankStatement>> {
        const page: PaginationResult<BankStatementModel> = await this.bankService.resolveStatements({
            page: query.page,
            limit: query.limit,
            accountId: query.filter?.accountId
        });
        return { ...page, items: page.items.map(statement => Object.assign(new BankStatement(), statement)) };
    }

    /**
     * Gets what a statement is called: the id the bank gave it.
     * @param statement - The statement.
     * @returns The id, empty without one.
     */
    override getLabel(statement: Partial<BankStatement>): string {
        return statement.bankStatementId ?? '';
    }
}