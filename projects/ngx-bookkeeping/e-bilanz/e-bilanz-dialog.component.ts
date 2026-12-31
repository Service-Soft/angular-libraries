import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { AnnualStatementObligationDialogData } from '@service-soft/ngx-bookkeeping/api';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { EBilanzObligationAction } from 'zibri-contract';

import { EBilanzComponent } from './e-bilanz.component';

/**
 * The E-Bilanz of a closed fiscal year in a dialog, which the annual statement opens from the obligation to file it,
 * once the app registers `resolveEBilanzObligationAction`: `ngx-e-bilanz` with its status, its deadline, its steps and
 * its records, headed by the E-Bilanz of the fiscal year. It gets an AnnualStatementObligationDialogData, whose
 * obligation says in its `grantedActions` what the user may do. It closes with the button of the dialog, on escape, by itself once
 * the E-Bilanz becomes filed in it, not when it was filed already, and once a link in it leads to another page.
 */
@Component({
    selector: 'ngx-e-bilanz-dialog',
    templateUrl: './e-bilanz-dialog.component.html',
    imports: [EBilanzComponent]
})
export class EBilanzDialogComponent {
    /**
     * The fiscal year, and its obligation, which says what the user may do.
     */
    protected readonly data: AnnualStatementObligationDialogData<EBilanzObligationAction> = inject<
        AnnualStatementObligationDialogData<EBilanzObligationAction>
    >(DIALOG_DATA);

    /**
     * The dialog, to close it.
     */
    protected readonly dialogRef: DialogRef = inject(DialogRef);

    /**
     * Whether the user may prepare and download the E-Bilanz, as the api grants it on its obligation.
     */
    protected readonly canPrepare: boolean = this.data.obligation.grantedActions.includes(EBilanzObligationAction.PREPARE);

    /**
     * Whether the user may send the E-Bilanz and mark it as filed by hand, as the api grants it on its obligation.
     */
    protected readonly canTransmit: boolean = this.data.obligation.grantedActions.includes(EBilanzObligationAction.TRANSMIT);

    /**
     * Whether the user may map accounts and upload the certificate, as the api grants it on its obligation.
     */
    protected readonly canManage: boolean = this.data.obligation.grantedActions.includes(EBilanzObligationAction.MANAGE);

    constructor() {
        // a link in it, like the one of a finding to the journal, leads to another page, which a modal dialog would hide.
        // A finding that links to an element in it only changes the fragment, which the router navigates to as well.
        const router: Router | null = inject(Router, { optional: true });
        router?.events.pipe(takeUntilDestroyed()).subscribe(event => {
            if (event instanceof NavigationStart && this.resolvePage(event.url) !== this.resolvePage(router.url)) {
                this.dialogRef.close();
            }
        });
    }

    private resolvePage(url: string): string {
        return url.split('#')[0] ?? url;
    }
}