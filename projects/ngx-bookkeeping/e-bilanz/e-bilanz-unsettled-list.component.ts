import { Component, input, InputSignal } from '@angular/core';

import { EBilanzUnsettledView } from './e-bilanz-unsettled-view.model';

/**
 * The transmissions of an E-Bilanz whose result is not known as a list, each with what the api said about it. Only
 * used by the warning about them.
 */
@Component({
    selector: 'ngx-e-bilanz-unsettled-list',
    templateUrl: './e-bilanz-unsettled-list.component.html',
    // the list is an item of the grid of the warning.
    host: { class: 'contents' }
})
export class EBilanzUnsettledListComponent {
    /**
     * The transmissions, as the warning names them.
     */
    readonly views: InputSignal<EBilanzUnsettledView[]> = input.required<EBilanzUnsettledView[]>();
}