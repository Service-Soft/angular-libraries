import { VatReasonChoice } from './vat-reason-choice.model';
import { VatReasonQuestion } from './vat-reason-question.model';

/**
 * What the amounts of an expense are for the VAT, like why the document states none, as far as the user said it, with what
 * ngx-vat-reason keeps of the questions, which isn't saved.
 */
export type VatReason = Partial<VatReasonChoice> & {
    /**
     * The code of the country the supplier is based in, like `IE`, which the answers depend on. Undefined while it isn't known.
     */
    countryId?: string,
    /**
     * Whether the user chose the country, rather than the supplier saying it.
     */
    isCountryChosen?: boolean,
    /**
     * What the api asks about the amounts of each VAT rate, undefined until it loaded.
     */
    questions?: VatReasonQuestion[]
};