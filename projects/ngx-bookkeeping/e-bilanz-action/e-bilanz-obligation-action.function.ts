import { inject, LOCALE_ID } from '@angular/core';
import { AnnualStatementObligationAction, BOOKKEEPING_CONFIG, BookkeepingFiscalYearUtilities, E_BILANZ_CONFIG, EBilanzCommonLabels } from '@service-soft/ngx-bookkeeping/api';

/**
 * Resolves the action of the annual statement on the obligation `e-bilanz` of the api: a button that opens the E-Bilanz
 * of the fiscal year in its dialog, with the texts of provideEBilanzConfig. Register it in the providers of the app,
 * `provideAnnualStatementObligationActions(resolveEBilanzObligationAction)`: an entry of its own, which loads the
 * E-Bilanz of `@service-soft/ngx-bookkeeping/e-bilanz` only once its dialog opens.
 * @returns The action.
 */
export function resolveEBilanzObligationAction(): AnnualStatementObligationAction {
    const labels: EBilanzCommonLabels = inject(E_BILANZ_CONFIG).labels.common;
    const dateFormat: Intl.DateTimeFormatOptions = inject(BOOKKEEPING_CONFIG).dateFormat;
    const locale: string = inject(LOCALE_ID);
    return {
        conformance: 'e-bilanz',
        name: 'e-bilanz',
        label: labels.file,
        doneLabel: labels.show,
        loadDialog: async () => (await import('@service-soft/ngx-bookkeeping/e-bilanz')).EBilanzDialogComponent,
        options: { size: 'lg', fullHeight: true, closeButton: true },
        heading: data => labels.eBilanz(BookkeepingFiscalYearUtilities.resolveLabel(data.fiscalYear, dateFormat, locale))
    };
}