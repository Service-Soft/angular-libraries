/**
 * Which page of the statements to load, as `GET /statements` takes it.
 */
export type BankStatementsQuery = {
    /**
     * The page, from 1 on.
     */
    page: number,
    /**
     * How many statements a page has, at most 100.
     */
    limit: number,
    /**
     * Only the statements of this account, by its id. Undefined for every account.
     */
    accountId?: string
};
