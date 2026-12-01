import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingFiscalYearsLabels } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';

import { ClosingProposalView } from './closing-proposal-view.model';

/**
 * An entry proposed before closing, with its lines and the button that posts it. Only used by the closing.
 */
@Component({
    selector: 'ngx-closing-proposal',
    templateUrl: './closing-proposal.component.html',
    imports: [ButtonComponent, ScrollRegionDirective],
    host: { class: 'grid gap-2 rounded-table border border-outline-variant px-4 py-3' }
})
export class ClosingProposalComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * The proposal.
     */
    readonly proposal: InputSignal<ClosingProposalView> = input.required<ClosingProposalView>();

    /**
     * Whether a posting or the closing is being sent, which the button waits for.
     */
    readonly disabled: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits when the user wants to post the proposal.
     */
    readonly posting: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;
}
