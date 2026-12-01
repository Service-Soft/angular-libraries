import { Component, input, InputSignal } from '@angular/core';

import { LedgerBalanceView } from './ledger-balance-view.model';

/**
 * A balance of the ledger: its amount, and its side after it, which screen readers read as a word. Only used by the
 * ledger.
 */
@Component({
    selector: 'ngx-ledger-balance',
    templateUrl: './ledger-balance.component.html',
    host: { class: 'contents' }
})
export class LedgerBalanceComponent {
    /**
     * The balance.
     */
    readonly balance: InputSignal<LedgerBalanceView> = input.required<LedgerBalanceView>();
}
