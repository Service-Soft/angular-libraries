import { inject, Injectable } from '@angular/core';
import { BankService } from '@service-soft/ngx-bank/api';
import { EntityClass } from '@service-soft/ngx-entity/entity';
import { EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { BankTransactionDetailsModel, FilterConfig, OrderConfig, PaginationResult } from 'zibri-contract';

import { BankStatementTransaction } from './bank-statement-transaction.entity';

/**
 * Reads the transactions first imported with a statement, its scope, for the table of ngx-entity in the dialog of the
 * statement, through the BankService. A transaction is imported, never changed here. The dialog of a statement
 * provides its own; provide it in the providers of a component of yours to use it there.
 */
@Injectable()
export class BankStatementTransactionService extends EntityService<
    BankStatementTransaction,
    FilterConfig<BankStatementTransaction>,
    OrderConfig<BankStatementTransaction>,
    string
> {
    private readonly bankService: BankService = inject(BankService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: EntityClass<BankStatementTransaction> = BankStatementTransaction;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.bankService.resolveTransactionsUrl();

    // the order of the api
    override readonly order: false = false;

    override async resolvePage(
        query: EntityPageQuery<BankStatementTransaction, FilterConfig<BankStatementTransaction>, OrderConfig<BankStatementTransaction>>,
        statementId?: string
    ): Promise<PaginationResult<BankStatementTransaction>> {
        const page: PaginationResult<BankTransactionDetailsModel> = await this.bankService.resolveTransactions({
            page: query.page,
            limit: query.limit,
            statementId
        });
        return { ...page, items: page.items.map(details => Object.assign(new BankStatementTransaction(), details.transaction)) };
    }
}