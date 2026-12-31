import { Component, computed, inject, input, InputSignal, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingStatementLabels } from '@service-soft/ngx-bookkeeping/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';

import { StatementTableComponent } from './statement-table.component';
import { StatementView } from './statement-view.model';

/**
 * A loaded statement: whether it is final, its table, the result of the fiscal year, and the accounts with a balance in
 * none of its positions. Only used by the statement.
 */
@Component({
    selector: 'ngx-statement-content',
    templateUrl: './statement-content.component.html',
    imports: [BadgeComponent, CalloutComponent, DataListComponent, StatementTableComponent],
    host: { class: 'grid gap-4' }
})
export class StatementContentComponent {
    /**
     * The statement.
     */
    readonly statement: InputSignal<StatementView> = input.required<StatementView>();

    /**
     * The texts of the statements.
     */
    protected readonly labels: BookkeepingStatementLabels = inject(BOOKKEEPING_CONFIG).labels.statements;

    /**
     * The result of the fiscal year, below the statement.
     */
    protected readonly resultItems: Signal<DataListItem[]> = computed(
        () => [{ label: this.labels.result, value: this.statement().result }]
    );
}