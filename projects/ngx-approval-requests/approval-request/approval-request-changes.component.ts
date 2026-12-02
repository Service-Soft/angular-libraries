import { Component, input, InputSignal } from '@angular/core';
import { ChangesComponent } from '@service-soft/ngx-change-sets/changes';

import { ApprovalRequestRowView } from './approval-request-row-view.model';

/**
 * The rows an approval request would write, each with the values it changes on it. Only used by the review.
 */
@Component({
    selector: 'ngx-approval-request-changes',
    templateUrl: './approval-request-changes.component.html',
    imports: [ChangesComponent],
    host: { class: 'grid gap-3' }
})
export class ApprovalRequestChangesComponent {
    /**
     * The rows.
     */
    readonly rows: InputSignal<ApprovalRequestRowView[]> = input.required<ApprovalRequestRowView[]>();

    /**
     * What the review says when the action changes no stored value.
     */
    readonly emptyLabel: InputSignal<string> = input.required<string>();
}