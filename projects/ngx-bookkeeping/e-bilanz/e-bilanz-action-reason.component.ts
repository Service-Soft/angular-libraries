import { Component, input, InputSignal } from '@angular/core';

import { EBilanzActionView } from './e-bilanz-action-view.model';

/**
 * Why a button of the filing of the E-Bilanz is disabled and how to enable it, by the id that describes the button.
 * Nothing while it is enabled. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-action-reason',
    templateUrl: './e-bilanz-action-reason.component.html',
    // the reason is an item of the grid of its button.
    host: { class: 'contents' }
})
export class EBilanzActionReasonComponent {
    /**
     * The button, and why it is disabled.
     */
    readonly action: InputSignal<EBilanzActionView> = input.required<EBilanzActionView>();
}