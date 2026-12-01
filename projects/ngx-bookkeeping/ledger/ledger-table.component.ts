import { Component, inject, input, InputSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingLedgerLabels } from '@service-soft/ngx-bookkeeping/api';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';

import { LedgerBalanceComponent } from './ledger-balance.component';
import { LedgerView } from './ledger-view.model';

/**
 * The table of the ledger: the balance before the period, each line with the balance after it, the sums of both sides
 * and the balance after. Only used by the ledger.
 */
@Component({
    selector: 'ngx-ledger-table',
    templateUrl: './ledger-table.component.html',
    imports: [LedgerBalanceComponent, ScrollRegionDirective],
    host: { class: 'block' }
})
export class LedgerTableComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * The ledger.
     */
    readonly ledger: InputSignal<LedgerView> = input.required<LedgerView>();

    /**
     * The texts of the ledger.
     */
    protected readonly labels: BookkeepingLedgerLabels = this.config.labels.ledger;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;
}
