import { Component, inject, input, InputSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingStatementLabels } from '@service-soft/ngx-bookkeeping/api';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';

import { StatementView } from './statement-view.model';

/**
 * The table of a statement: its positions in their order, each indented by its depth, with its amount and the one of
 * the fiscal year before. Only used by the statement.
 */
@Component({
    selector: 'ngx-statement-table',
    templateUrl: './statement-table.component.html',
    imports: [ScrollRegionDirective],
    host: { class: 'block' }
})
export class StatementTableComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * The statement.
     */
    readonly statement: InputSignal<StatementView> = input.required<StatementView>();

    /**
     * The texts of the statements.
     */
    protected readonly labels: BookkeepingStatementLabels = this.config.labels.statements;
}
