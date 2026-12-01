import { Component } from '@angular/core';
import { StatementComponent } from '@service-soft/ngx-bookkeeping/statement';
import { BookkeepingStatementType } from 'zibri-contract';

/**
 * The income statement of the books of provideBookkeepingConfig: `<ngx-income-statement />`. It shows the revenue and
 * the expenses of a fiscal year, the one of today at first, by position, with the figures of the year before and the
 * result of the year, and every account with a balance in none of its positions, in the form that applies to the
 * fiscal year or another form of the api the user chooses. It downloads as a pdf.
 */
@Component({
    selector: 'ngx-income-statement',
    templateUrl: './income-statement.component.html',
    imports: [StatementComponent],
    host: { class: 'block' }
})
export class IncomeStatementComponent {
    /**
     * The statement it shows.
     */
    protected readonly type: BookkeepingStatementType = BookkeepingStatementType.INCOME_STATEMENT;
}
