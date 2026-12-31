import { inject } from '@angular/core';
import { BANK_CONFIG, BankConfig } from '@service-soft/ngx-bank/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { BankStatementModel, FileReference } from 'zibri-contract';

/**
 * What the views show of a statement.
 */
type BankStatementShown = Pick<
    BankStatementModel,
    'id' | 'bankStatementId' | 'accountId' | 'periodStart' | 'periodEnd' | 'openingBalance' | 'closingBalance' | 'currency' | 'format'
    | 'file' | 'importedAt'
>;

/**
 * A statement of a bank account, as the table of the statements and its dialog show it. Its texts are the ones of
 * provideBankConfig.
 */
export class BankStatement implements BankStatementShown {
    /**
     * The id the api gave the statement.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * The id the bank gave it.
     */
    @Property.string({ displayName: () => getConfig().labels.statements.statement })
    bankStatementId!: string;

    /**
     * The account it is of.
     */
    @Property.string({ displayName: () => getConfig().labels.common.account, format: 'uuid' })
    accountId!: string;

    /**
     * The last day it covers, which the table shows the whole period by.
     */
    @Property.date({ displayName: () => getConfig().labels.common.period })
    periodEnd!: Date;

    /**
     * The balance it starts with, a decimal string.
     */
    @Property.string({ displayName: () => getConfig().labels.common.openingBalance })
    openingBalance!: string;

    /**
     * The balance it ends with, a decimal string.
     */
    @Property.string({ displayName: () => getConfig().labels.common.closingBalance })
    closingBalance!: string;

    /**
     * When it was imported.
     */
    @Property.date({ displayName: () => getConfig().labels.statements.importedAt })
    importedAt!: Date;

    // what the dialog shows beside.
    /**
     * The first day it covers.
     */
    periodStart!: Date;

    /**
     * The currency of its balances, like 'EUR'.
     */
    currency!: string;

    /**
     * The format of its file, like 'camt.053.001.08'.
     */
    format!: string;

    /**
     * The file it was imported from, or null when it isn't kept.
     */
    file!: FileReference | null;
}

/**
 * Gets the config of the bank, as a text of the table runs in its injection context.
 * @returns The config.
 */
function getConfig(): BankConfig {
    return inject(BANK_CONFIG);
}