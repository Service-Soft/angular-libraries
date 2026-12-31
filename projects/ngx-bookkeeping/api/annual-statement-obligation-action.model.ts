import { Type } from '@angular/core';
import { DialogOptions } from '@service-soft/ui/dialog';

import { AnnualStatementObligationDialogData } from './annual-statement-obligation-dialog-data.model';

/**
 * What the annual statement offers for an obligation of the api instead of marking it as done by hand: a button that
 * opens a dialog, like the E-Bilanz to file it. Registered with provideAnnualStatementObligationActions, by the
 * conformance and the name the api gives the obligation.
 */
export type AnnualStatementObligationAction = {
    /**
     * The name of the conformance that asks for the obligation, like 'hgb-corporation'.
     */
    conformance: string,
    /**
     * The name of the obligation, unique within its conformance, like 'disclosure'.
     */
    name: string,
    /**
     * The button while the obligation is open, like 'Disclose'.
     */
    label: string,
    /**
     * The button once the obligation is done, like 'Show disclosure'. Without it, a done obligation has no button.
     */
    doneLabel?: string,
    /**
     * Loads the component the dialog shows, best with a dynamic import, so its code only loads once the user opens it:
     * `async () => (await import('./disclosure-dialog.component')).DisclosureDialogComponent`. It gets an
     * AnnualStatementObligationDialogData as DIALOG_DATA of @service-soft/ui/dialog, and checks itself what the user may
     * do, as the button shows to every user.
     * @returns The component.
     */
    loadDialog: () => Promise<Type<unknown>>,
    /**
     * How the dialog behaves, like its size. The defaults of the DialogService when left out.
     */
    options?: DialogOptions,
    /**
     * The heading of the dialog, for the fiscal year and the obligation it opens for, like 'Disclosure 2025'. It names
     * the dialog, which shows it above the component, with `closeButton` of the options next to it.
     */
    heading?: (data: AnnualStatementObligationDialogData) => string
};