import { BookkeepingSettingsModel, ExpenseModel, FixedAssetDetailsModel, InputTaxObjectModel, InvoiceModel, JournalEntryDetailsModel, VatInvoiceKindsModel, VatNumberCheckDetailsModel, VatReplacementModel, VatSaleNumberModel } from 'zibri-contract';

/**
 * What posted to the books: the entry posted, like a reversal, the expense whose recording or correction posted its
 * entry, whose id is its `postedEntryId`, the fixed asset whose recording, correction or disposal posted its months
 * or its book value left, the settings whose VAT method posted what corrects the VAT, what an invoice replaces, whose
 * answer may have posted the same, like what was sold with an invoice that charges no VAT, the check of a VAT ID that was
 * explained and the VAT ID a customer told later, which post nothing and settle questions about the VAT, the invoice issued
 * in place of one that stated its VAT wrongly, or something added to the list of the input tax to correct, changed or
 * removed there, of which only the id is certain.
 */
export type BookkeepingPosting =
    | JournalEntryDetailsModel
    | ExpenseModel
    | FixedAssetDetailsModel
    | BookkeepingSettingsModel
    | VatReplacementModel
    | VatInvoiceKindsModel
    | VatNumberCheckDetailsModel
    | VatSaleNumberModel
    | InvoiceModel
    | Pick<InputTaxObjectModel, 'id'>;