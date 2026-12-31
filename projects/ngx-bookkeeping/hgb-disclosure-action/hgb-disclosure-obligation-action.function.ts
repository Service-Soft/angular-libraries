import { inject, LOCALE_ID } from '@angular/core';
import { AnnualStatementObligationAction, BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingFiscalYearUtilities, BookkeepingHgbDisclosureLabels } from '@service-soft/ngx-bookkeeping/api';

import { HgbDisclosureDialogComponent } from './hgb-disclosure-dialog.component';

/**
 * Resolves the action of the annual statement on the obligation `disclosure` of the conformance `hgb-corporation` of
 * the api: a button that opens a dialog, which downloads the balance sheet a micro GmbH or UG deposits with the company
 * register, links to the Publikations-Plattform to upload it, and marks the disclosure as done, once the deposit was
 * downloaded. For every other company, it links to the Publikations-Plattform and marks the disclosure as done. With the
 * texts `hgbDisclosure` of provideBookkeepingConfig. Register it in the providers of the app,
 * `provideAnnualStatementObligationActions(resolveHgbDisclosureObligationAction)`.
 * @returns The action.
 */
export function resolveHgbDisclosureObligationAction(): AnnualStatementObligationAction {
    const config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);
    const labels: BookkeepingHgbDisclosureLabels = config.labels.hgbDisclosure;
    const locale: string = inject(LOCALE_ID);
    return {
        conformance: 'hgb-corporation',
        name: 'disclosure',
        label: labels.disclose,
        doneLabel: labels.show,
        // small enough to load with the app
        loadDialog: async () => await Promise.resolve(HgbDisclosureDialogComponent),
        // wide enough for the values of the deposit and the steps to read without wrapping word by word
        options: { size: 'lg', closeButton: true },
        heading: data => labels.title(BookkeepingFiscalYearUtilities.resolveLabel(data.fiscalYear, config.dateFormat, locale))
    };
}