import { inject, LOCALE_ID } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property, StringOption } from '@service-soft/ngx-entity/entity';
import { VatMethod, VatMethodOfferModel } from 'zibri-contract';

import { VatMethodOfferUtilities } from './vat-method-offer.utilities';

/**
 * The change of the VAT method as the form of its dialog asks for it: one of those the api offers, or the method, its
 * first day, and how the VAT was owed before it, only for books with invoices from before that day. Only used by the VAT
 * method.
 */
export class VatMethodChoice {
    /**
     * The changes the api offers, which the form is opened with. Without any, it asks for the method right away.
     */
    offers?: VatMethodOfferModel[];

    /**
     * The days the method can start on, at midnight UTC, which the form is opened with.
     */
    startDays?: Date[];

    /**
     * Whether the form asks how the VAT was owed before, which the preview of the api says.
     */
    asksBefore?: boolean;

    /**
     * The key of the change, or that of another one, which the user describes themselves.
     */
    @Property.string({
        displayName: () => getLabels().change,
        displayStyle: 'dropdown',
        display: choice => (choice.offers?.length ?? 0) > 0,
        options: choice => resolveOfferOptions(choice.offers ?? []),
        defaultWidths: [12, 12, 12]
    })
    offer?: string;

    /**
     * When the VAT is owed.
     */
    @Property.string({
        displayName: () => getLabels().method,
        displayStyle: 'dropdown',
        display: choice => isOther(choice),
        options: () => resolveMethodOptions(),
        defaultWidths: [6, 6, 12]
    })
    method!: VatMethod;

    /**
     * The first day of the method, as the api takes it in a query, like '2026-01-01'.
     */
    @Property.string({
        displayName: () => getLabels().validFrom,
        description: () => getLabels().validFromHint,
        displayStyle: 'dropdown',
        display: choice => isOther(choice),
        options: choice => resolveStartOptions(choice.startDays ?? []),
        defaultWidths: [6, 6, 12]
    })
    validFrom!: string;

    /**
     * How the VAT was owed before that day.
     */
    @Property.string({
        displayName: () => getLabels().before,
        description: () => getLabels().beforeHint,
        displayStyle: 'dropdown',
        display: choice => isOther(choice) && choice.asksBefore === true,
        options: () => resolveMethodOptions(),
        defaultWidths: [12, 12, 12]
    })
    before?: VatMethod;
}

/**
 * Whether the user describes the change themselves, as they said so or as the api offers none.
 * @param choice - The values of the form.
 * @returns Whether they do.
 */
function isOther(choice: Partial<VatMethodChoice>): boolean {
    return !choice.offers?.length || choice.offer === VatMethodOfferUtilities.OTHER;
}

/**
 * Resolves the options of the change, each with why the company needs to or may make it, and another one at the end.
 * @param offers - The changes the api offers.
 * @returns The options.
 */
function resolveOfferOptions(offers: VatMethodOfferModel[]): StringOption[] {
    const { dateFormat, labels: { vat } }: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);
    const locale: string = inject(LOCALE_ID);
    return [
        ...offers.map(offer => ({
            label: vat.changes[offer.method](BookkeepingDayUtilities.format(offer.validFrom, dateFormat, locale)),
            description: offer.reason,
            value: VatMethodOfferUtilities.getKey(offer)
        })),
        { label: vat.otherChange, description: vat.otherChangeHint, value: VatMethodOfferUtilities.OTHER }
    ];
}

/**
 * Resolves the options of a method.
 * @returns The options.
 */
function resolveMethodOptions(): StringOption[] {
    return Object.entries(getLabels().methods).map(([value, label]) => ({ label, value }));
}

/**
 * Resolves the options of the first day, each by its month, like 'January 2026', and one inside a month, like the start
 * of the books of a company founded in it, by its day.
 * @param days - The days, at midnight UTC.
 * @returns The options.
 */
function resolveStartOptions(days: Date[]): StringOption[] {
    const { dateFormat }: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);
    const locale: string = inject(LOCALE_ID);
    return days.map(day => ({
        label: BookkeepingDayUtilities.format(day, day.getUTCDate() === 1 ? { year: 'numeric', month: 'long' } : dateFormat, locale),
        value: BookkeepingDayUtilities.getQueryValue(day)
    }));
}

/**
 * Gets the texts of the VAT, as a text of the form runs in its injection context.
 * @returns The texts of the VAT.
 */
function getLabels(): BookkeepingVatLabels {
    return inject(BOOKKEEPING_CONFIG).labels.vat;
}
