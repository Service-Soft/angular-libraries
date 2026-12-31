import { inject, LOCALE_ID } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCountryUtilities, BookkeepingExpensesLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';

/**
 * Who issued the document of an expense, as the document states it: `@Property.object({ cls: () => ExpenseSupplier })`
 * of an Expense. Its texts are the ones of provideBookkeepingConfig.
 */
export class ExpenseSupplier {
    /**
     * The name of the supplier.
     */
    @Property.string({ displayName: () => getLabels().supplierName })
    name!: string;

    /**
     * The VAT identification number of the supplier, if the document states one.
     */
    @Property.string({ displayName: () => getLabels().vatId, required: false })
    vatId?: string;

    /**
     * The address of the supplier, its lines separated by line breaks, if the document states one.
     */
    @Property.string({
        displayName: () => getLabels().supplierAddress,
        description: () => getLabels().supplierAddressHint,
        displayStyle: 'textarea',
        required: false,
        defaultWidths: [12, 12, 12]
    })
    address?: string;

    /**
     * The code of the country the supplier is based in, like `IE`, which the form fills in from its VAT ID. Why a document
     * states no VAT depends on it.
     */
    @Property.string<ExpenseSupplier>({
        displayName: () => getLabels().supplierCountry,
        description: () => getLabels().supplierCountryHint,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        options: ({ countryId }) => BookkeepingCountryUtilities.resolveOptions(inject(LOCALE_ID), countryId),
        required: false
    })
    countryId?: string;
}

/**
 * Gets the texts of the expenses of the app, as a text of the form runs in its injection context.
 * @returns The texts of the expenses.
 */
function getLabels(): BookkeepingExpensesLabels {
    return inject(BOOKKEEPING_CONFIG).labels.expenses;
}