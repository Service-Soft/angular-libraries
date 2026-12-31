import { BookkeepingVatMethodModel, PostingRuleSetModel, VatPaymentAccountsModel, VatPurchaseAccountDetailsModel, VatStatedKindModel, VatUnchargedKindModel } from 'zibri-contract';

/**
 * What the books say about the VAT, which a JournalEntry reads its lines by: JournalEntryService.resolveVatBooks loads it.
 */
export type JournalEntryVatBooks = {
    /**
     * The VAT methods of the books, none for books that work out no VAT.
     */
    methods: BookkeepingVatMethodModel[],
    /**
     * The posting rules of every fiscal year, as an account of an earlier one still holds its VAT.
     */
    ruleSets: PostingRuleSetModel[],
    /**
     * The accounts of VAT the company owes itself instead of a supplier, of its input tax and of import VAT, with what each
     * holds the VAT of.
     */
    purchaseAccounts: VatPurchaseAccountDetailsModel[],
    /**
     * The accounts of something bought, each with what to ask about its VAT, and those it is paid from or owed on.
     */
    paymentAccounts: VatPaymentAccountsModel,
    /**
     * What may be sold without VAT although it isn't exempt.
     */
    unchargedKinds: VatUnchargedKindModel[],
    /**
     * What a return states apart of what is sold with VAT or exempt from it.
     */
    statedKinds: VatStatedKindModel[]
};