import { BookkeepingDayUtilities, VatSaleQuery } from '@service-soft/ngx-bookkeeping/api';
import { VatModel, VatSaleKindModel, VatSaleQuestionModel } from 'zibri-contract';

import { VatSaleCustomer } from './vat-sale-customer.model';
import { VatSaleInvoice } from './vat-sale-invoice.model';

// the codes the api takes, which an address the user types has only once it is complete
const COUNTRY_ID: RegExp = /^[A-Z]{2}$/;

/**
 * Works out the VAT of an item from what was sold. Only used by VatSaleFieldComponent.
 */
export abstract class VatSaleUtilities {
    /**
     * Resolves the day the VAT of an invoice is judged by.
     * @param invoice - The invoice.
     * @returns The day at midnight UTC, undefined while the invoice says none.
     */
    static resolveDay({ performancePeriod, performanceDate, startsOn }: VatSaleInvoice): Date | undefined {
        const day: Date | null | undefined = performancePeriod?.end ?? performanceDate ?? startsOn;
        return day == undefined ? undefined : BookkeepingDayUtilities.resolveDay(day);
    }

    /**
     * Resolves what the api is asked about.
     * @param day - The day the VAT is judged by.
     * @param customer - The customer.
     * @returns What is known, undefined while the country of the customer isn't.
     */
    static resolveQuery(day: Date, customer: Partial<VatSaleCustomer>): VatSaleQuery | undefined {
        const { countryId, company } = customer;
        const vatNumber: string | undefined = customer.vatNumber?.trim() || undefined;
        return countryId == undefined || !COUNTRY_ID.test(countryId)
            ? undefined
            // as the api judges it once the invoice is issued
            : { day, countryId, isBusiness: company === true || vatNumber != undefined, vatNumber };
    }

    /**
     * Resolves the VAT of an item once the api answered what to ask about it, for the first time or for another customer or
     * day.
     * @param vat - The VAT the item has, undefined for none.
     * @param question - What the api asks.
     * @param previous - What it asked before, undefined for the first time.
     * @returns The VAT, undefined where the user needs to say what was sold.
     */
    static resolveAsked(vat: VatModel | undefined, question: VatSaleQuestionModel, previous: VatSaleQuestionModel | undefined): VatModel | undefined {
        const { kinds, proposedKind, isRequired } = question;
        const proposed: VatSaleKindModel | undefined = kinds.find(({ name }) => name === proposedKind);
        if (vat?.kind == undefined) {
            // an item that doesn't say it keeps what it states where nobody needs to know, unless the proposal states the same
            const isKept: boolean = vat != undefined && !isRequired && (proposed == undefined || this.findAlike(vat, proposed) == undefined);
            return isKept ? vat : proposed && this.resolveVat(vat, proposed);
        }
        const said: VatSaleKindModel | undefined = kinds.find(({ name }) => name === vat.kind);
        if (said != undefined && previous == undefined) {
            return vat;
        }
        // what was only proposed for the customer before says nothing about this one
        const kind: VatSaleKindModel | undefined = said == undefined || vat.kind === previous?.proposedKind ? proposed : said;
        return kind && this.resolveVat(vat, kind);
    }

    /**
     * Resolves the VAT of an item that is something else now.
     * @param vat - The VAT it has, undefined for none.
     * @param kind - What it is.
     * @returns The VAT of the kind the item states already, with its own reason, else the usual one.
     */
    static resolveVat(vat: VatModel | undefined, kind: VatSaleKindModel): VatModel | undefined {
        const alike: VatModel | undefined = this.findAlike(vat, kind);
        // the reason of another kind names another provision
        const isReasonKept: boolean = vat?.exemptionReason != undefined && (vat.kind == undefined || vat.kind === kind.name);
        return alike != undefined && isReasonKept
            ? { ...alike, exemptionReason: vat?.exemptionReason }
            : alike ?? kind.vats[0];
    }

    private static findAlike(vat: VatModel | undefined, { vats }: VatSaleKindModel): VatModel | undefined {
        return vats.find(({ rate, categoryCode }) => rate === vat?.rate && categoryCode === vat.categoryCode);
    }
}
