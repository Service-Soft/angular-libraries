import { Component } from '@angular/core';
import { StatementComponent } from '@service-soft/ngx-bookkeeping/statement';
import { BookkeepingStatementType } from 'zibri-contract';

/**
 * The balance sheet of the books of provideBookkeepingConfig: `<ngx-balance-sheet />`. It shows the assets, equity and
 * liabilities of a fiscal year, the one of today at first, by position, with the figures of the year before and the
 * result of the year, and every account with a balance in none of its positions, in the form that applies to the
 * fiscal year or another form of the api the user chooses. It downloads as a pdf.
 */
@Component({
    selector: 'ngx-balance-sheet',
    templateUrl: './balance-sheet.component.html',
    imports: [StatementComponent],
    host: { class: 'block' }
})
export class BalanceSheetComponent {
    /**
     * The statement it shows.
     */
    protected readonly type: BookkeepingStatementType = BookkeepingStatementType.BALANCE_SHEET;
}
