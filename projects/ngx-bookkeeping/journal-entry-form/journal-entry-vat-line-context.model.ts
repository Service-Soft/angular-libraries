import { PostingRulesModel, VatMethod, VatPurchaseAccountDetailsModel } from 'zibri-contract';

/**
 * What the lines of an entry are read by, to say what they mean for the VAT.
 */
export type JournalEntryVatLineContext = {
    /**
     * The posting rules of the day of the entry, as JournalEntryVatUtilities.resolveRules answers them.
     */
    rules: PostingRulesModel,
    /**
     * The accounts of VAT the company owes itself instead of a supplier, of its input tax and of import VAT.
     */
    purchaseAccounts: VatPurchaseAccountDetailsModel[],
    /**
     * The VAT method of the day the work was done.
     */
    method: VatMethod,
    /**
     * Whether what a customer pays can make VAT owed, like by payments, also of what was sold before the method changed.
     */
    isPaymentTaxed: boolean,
    /**
     * The decimals of the currency.
     */
    fractionDigits: number,
    /**
     * What was bought, by its name, where an account holds the VAT of several. Undefined while it is open.
     */
    purchaseKind?: string
};