import { VatCase, VatPurchaseAccountKindModel } from 'zibri-contract';

/**
 * What an account of the posting rules holds: the VAT of a rate, of what is sold or of what is bought.
 */
export type JournalEntryVatAccountRole = {
    /**
     * What the VAT is of.
     */
    case: VatCase.TAXED | VatCase.INPUT_TAX,
    /**
     * The rate in percent, undefined for VAT without one, like import VAT.
     */
    rate: number | undefined,
    /**
     * Whether it is owed or deducted on a day, rather than waiting for a payment.
     */
    due: boolean,
    /**
     * What was bought, for VAT the company owes itself, for its input tax and for import VAT, undefined for any other.
     */
    kinds?: VatPurchaseAccountKindModel[]
};
