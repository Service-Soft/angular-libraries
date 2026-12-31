import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';

import { InvoiceReplacementUtilities } from './invoice-replacement.utilities';

/**
 * Which cancelled invoices an invoice replaces, for a form that asks it before a draft is issued, as the month its VAT is
 * owed in depends on it. Open the form with `offeredNumbers`, and send what
 * `InvoiceReplacementUtilities.resolveNumbers` makes of it.
 */
export class InvoiceReplacement {
    /**
     * The numbers of the cancelled invoices offered, which the form is opened with.
     */
    offeredNumbers?: string[];

    /**
     * What it replaces: one of the invoices offered, none, or others.
     */
    @Property.string({
        displayName: () => getLabels().replaces,
        displayStyle: 'dropdown',
        options: replacement => InvoiceReplacementUtilities.resolveOptions(replacement.offeredNumbers ?? [], getLabels()),
        position: { row: 1 }
    })
    replaces!: string;

    /**
     * The numbers of the invoices it replaces, where the user names them.
     */
    @Property.array({
        displayName: () => getLabels().replacedInvoiceNumbers,
        description: () => getLabels().replacedInvoiceNumbersHint,
        display: replacement => InvoiceReplacementUtilities.isOther(replacement.replaces),
        minItems: 1,
        items: { type: 'string', loadOptions: async replacement => await Promise.resolve(replacement.offeredNumbers ?? []) },
        position: { row: 2 }
    })
    replacedNumbers!: string[];
}

/**
 * Gets the texts of the VAT, as a text of the form runs in its injection context.
 * @returns The texts of the VAT.
 */
function getLabels(): BookkeepingVatLabels {
    return inject(BOOKKEEPING_CONFIG).labels.vat;
}
