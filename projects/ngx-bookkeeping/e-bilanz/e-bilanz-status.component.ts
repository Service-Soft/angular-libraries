import { Component, computed, inject, input, InputSignal, Signal } from '@angular/core';
import { E_BILANZ_CONFIG, EBilanzCommonLabels } from '@service-soft/ngx-bookkeeping/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { EBilanzStateModel } from 'zibri-contract';

import { EBilanzPhase } from './e-bilanz-phase.type';
import { EBilanzStatusView } from './e-bilanz-status-view.model';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * The status of an E-Bilanz as a badge: filed, filed while it is being corrected, prepared, prepared before the books
 * changed, or not prepared. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-status',
    templateUrl: './e-bilanz-status.component.html',
    imports: [BadgeComponent],
    // the badge is an item of the row of the heading.
    host: { class: 'contents' }
})
export class EBilanzStatusComponent {
    /**
     * The E-Bilanz of the fiscal year.
     */
    readonly state: InputSignal<EBilanzStateModel> = input.required<EBilanzStateModel>();

    private readonly labels: EBilanzCommonLabels = inject(E_BILANZ_CONFIG).labels.common;

    /**
     * What the badge says, and its color.
     */
    protected readonly status: Signal<EBilanzStatusView> = computed(() => {
        const phase: EBilanzPhase = EBilanzViewUtilities.resolvePhase(this.state());
        if (phase !== 'filed' && this.state().filed) {
            return { label: this.labels.correcting, color: 'secondary' };
        }
        switch (phase) {
            case 'filed': {
                return { label: this.labels.filed, color: 'success' };
            }
            case 'unprepared': {
                return { label: this.labels.notPrepared, color: 'neutral' };
            }
            case 'outdated': {
                return { label: this.labels.outdated, color: 'error' };
            }
            case 'prepared':
            case 'tested': {
                return { label: this.labels.prepared, color: 'primary' };
            }
        }
    });
}