import { BookkeepingSettingsModel, FiscalYearModel, VatMethodOfferModel } from 'zibri-contract';

/**
 * What the dialog of the VAT method gets.
 */
export type VatMethodDialogData = {
    /**
     * The settings of the books, with the method there is.
     */
    settings: BookkeepingSettingsModel,
    /**
     * The fiscal years of the books, the earliest first, one at least.
     */
    fiscalYears: FiscalYearModel[],
    /**
     * The changes the company needs to make or may make, those the law asks for first.
     */
    offers: VatMethodOfferModel[]
};