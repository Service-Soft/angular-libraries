import { Component, inject, input, InputSignal } from '@angular/core';
import { E_BILANZ_CONFIG, EBilanzReviewLabels } from '@service-soft/ngx-bookkeeping/api';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';
import { EBilanzFixedAssetValueModel } from 'zibri-contract';

import { EBilanzFixedAssetView } from './e-bilanz-fixed-asset-view.model';

/**
 * The statement of changes in fixed assets of the content of an E-Bilanz as a table: each row with its values, NIL for
 * one the books don't state. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-fixed-assets-table',
    templateUrl: './e-bilanz-fixed-assets-table.component.html',
    imports: [ScrollRegionDirective],
    // the table scrolls sideways where it is narrow, which it only does as the item of the grid itself.
    host: { class: 'contents' }
})
export class EBilanzFixedAssetsTableComponent {
    /**
     * The columns, those of its first row, as every row has the same.
     */
    readonly columns: InputSignal<EBilanzFixedAssetValueModel[]> = input.required<EBilanzFixedAssetValueModel[]>();

    /**
     * What the table states, its caption, which tells it apart from the other tables of the statement.
     */
    readonly caption: InputSignal<string> = input.required<string>();

    /**
     * The rows, in the order of the taxonomy.
     */
    readonly rows: InputSignal<EBilanzFixedAssetView[]> = input.required<EBilanzFixedAssetView[]>();

    /**
     * The texts of the content.
     */
    protected readonly labels: EBilanzReviewLabels = inject(E_BILANZ_CONFIG).labels.review;
}