/**
 * The texts of the warnings of the books, like the revenue of a small business nearing its limit, of
 * `@service-soft/ngx-bookkeeping/warnings`, to translate them. The warnings themselves come from the api, in the language
 * of the request.
 */
export type BookkeepingWarningsLabels = {
    /**
     * The heading above the warnings.
     */
    title: string,
    /**
     * What it says when the warnings couldn't be loaded.
     */
    failed: string
};