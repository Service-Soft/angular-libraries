import { BookkeepingDayUtilities } from '@service-soft/ngx-bookkeeping/api';
import { VatMethodOfferModel } from 'zibri-contract';

/**
 * Tells the changes of the VAT method apart that the form of its dialog offers. Only used by the VAT method.
 */
export abstract class VatMethodOfferUtilities {
    /**
     * The key of a change the api doesn't offer, which the user describes themselves.
     */
    static readonly OTHER: string = 'OTHER';

    /**
     * Gets the key of a change the api offers, by its method and its first day.
     * @param offer - The change.
     * @returns The key.
     */
    static getKey(offer: VatMethodOfferModel): string {
        return `${offer.method} ${BookkeepingDayUtilities.getQueryValue(offer.validFrom)}`;
    }

    /**
     * Finds the change of a key.
     * @param offers - The changes the api offers.
     * @param key - The key.
     * @returns The change, undefined for one the user describes themselves and while none is chosen.
     */
    static findByKey(offers: VatMethodOfferModel[], key: string | undefined): VatMethodOfferModel | undefined {
        return offers.find(offer => this.getKey(offer) === key);
    }
}
