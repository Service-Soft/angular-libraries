import { VatPurchaseKindModel } from 'zibri-contract';

import { VatReasonChoice } from './vat-reason-choice.model';

/**
 * What the api asks about the amounts of a VAT rate, for the country of the supplier.
 */
export type VatReasonQuestion = {
    /**
     * The VAT rate in percent the document states, 0 for amounts without VAT.
     */
    rate: number,
    /**
     * Whether the user is asked.
     */
    isAsked: boolean,
    /**
     * The answers the api offers, none where the user isn't asked, and while the country isn't known.
     */
    kinds: VatPurchaseKindModel[],
    /**
     * The answer of the last document of the supplier with amounts of the rate, undefined for none that is offered.
     */
    proposed?: VatReasonChoice,
    /**
     * The number of that document, while its answer is only proposed.
     */
    proposedBy?: string
};