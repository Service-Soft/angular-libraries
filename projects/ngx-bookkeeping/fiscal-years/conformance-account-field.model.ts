import { EntityDefinition } from '@service-soft/entity-form-definitions';

/**
 * An account a conformance asks of the posting rules, like the legal reserve of a UG, as the posting rules form shows it.
 */
export type ConformanceAccountField = {
    /**
     * The name of the conformance, the key of its accounts in `conformanceAccounts`, like `ug-legal-reserve`.
     */
    conformance: string,
    /**
     * The key of the account, like `legalReserveAccountId`.
     */
    key: string,
    /**
     * What it is called, in the language of the api.
     */
    label: string,
    /**
     * What it is for, in the language of the api, undefined where the api says nothing about it.
     */
    description: string | undefined,
    /**
     * Whether the api requires it on its own.
     */
    required: boolean,
    /**
     * Whether it is a list of accounts, like the expenses that are not deductible, rather than one.
     */
    multiple: boolean,
    /**
     * The form of a row, for a list whose rows say more of each account than which one it is, like the pension commitment
     * it pays, naming the account in `accountId`. Undefined for one account and a list of them.
     */
    row: EntityDefinition | undefined
};