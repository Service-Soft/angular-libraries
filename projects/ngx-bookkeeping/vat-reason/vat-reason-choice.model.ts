/**
 * Why a document states no VAT, as the api takes it.
 */
export type VatReasonChoice = {
    /**
     * The `name` of the kind of the api, like `EU_SERVICE`.
     */
    vatKind: string,
    /**
     * The VAT rate in percent the company owes itself instead of the supplier, undefined for a kind without any.
     */
    owedRate?: number
};