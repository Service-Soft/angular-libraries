import { Component, input, InputSignal } from '@angular/core';
import { CalloutComponent } from '@service-soft/ui/callout';

import { EBilanzOutcome } from './e-bilanz-outcome.model';

/**
 * An alert with what a request of the E-Bilanz was refused with, or why it failed: the message of the api, and what
 * the tax administration said, one item each. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-error',
    templateUrl: './e-bilanz-error.component.html',
    imports: [CalloutComponent],
    host: { class: 'block', role: 'alert' }
})
export class EBilanzErrorComponent {
    /**
     * What the request was answered with.
     */
    readonly outcome: InputSignal<EBilanzOutcome> = input.required<EBilanzOutcome>();
}