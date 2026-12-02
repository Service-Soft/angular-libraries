import { Component, inject, input, InputSignal } from '@angular/core';
import { E_BILANZ_CONFIG, EBilanzReviewLabels } from '@service-soft/ngx-bookkeeping/api';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';

import { EBilanzStatementView } from './e-bilanz-statement-view.model';

/**
 * A statement of the content of an E-Bilanz as the table it is on paper: each position with its amount, NIL for one the
 * books don't state, and the accounts it is made of below it. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-statement-table',
    templateUrl: './e-bilanz-statement-table.component.html',
    imports: [ScrollRegionDirective],
    // the table scrolls sideways where it is narrow, which it only does as the item of the grid itself.
    host: { class: 'contents' }
})
export class EBilanzStatementTableComponent {
    /**
     * The statement with its positions.
     */
    readonly statement: InputSignal<EBilanzStatementView> = input.required<EBilanzStatementView>();

    /**
     * The texts of the content.
     */
    protected readonly labels: EBilanzReviewLabels = inject(E_BILANZ_CONFIG).labels.review;
}