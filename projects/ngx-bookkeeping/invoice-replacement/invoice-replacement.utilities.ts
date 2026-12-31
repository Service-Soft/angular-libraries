import { BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { StringOption } from '@service-soft/ngx-entity/entity';

import type { InvoiceReplacement } from './invoice-replacement.model';

// what an invoice replaces, as the value of the select: an offered invoice by its number, which could read like one of the
// other two, so it has a prefix.
const OFFERED_PREFIX: string = 'INVOICE:';
const NONE: string = 'NONE';
const OTHER: string = 'OTHER';

/**
 * What a form that asks which cancelled invoices an invoice replaces offers, like that of `InvoiceReplacement`.
 */
export abstract class InvoiceReplacementUtilities {
    /**
     * Resolves what an invoice may replace: each cancelled invoice offered, none, or others the user names.
     * @param offeredNumbers - The numbers of the invoices offered.
     * @param labels - The texts of the VAT.
     * @returns The options.
     */
    static resolveOptions(offeredNumbers: string[], labels: BookkeepingVatLabels): StringOption[] {
        return [
            ...offeredNumbers.map(number => ({ label: number, value: `${OFFERED_PREFIX}${number}` })),
            { label: labels.replacesNone, value: NONE },
            { label: labels.replacesOther, value: OTHER }
        ];
    }

    /**
     * Whether the user names the numbers of the invoices.
     * @param replaces - The chosen option.
     * @returns Whether they do.
     */
    static isOther(replaces: string | undefined): boolean {
        return replaces === OTHER;
    }

    /**
     * Resolves the numbers of the invoices an invoice replaces.
     * @param replacement - The values of the form.
     * @returns The numbers, none for an invoice that replaces none, or undefined while the user said too little.
     */
    static resolveNumbers({ replaces, replacedNumbers }: Partial<Pick<InvoiceReplacement, 'replaces' | 'replacedNumbers'>>): string[] | undefined {
        if (this.isOther(replaces)) {
            // the numbers named only count for others.
            return replacedNumbers?.length ? replacedNumbers : undefined;
        }
        if (replaces === NONE) {
            return [];
        }
        return replaces?.startsWith(OFFERED_PREFIX) ? [replaces.slice(OFFERED_PREFIX.length)] : undefined;
    }
}