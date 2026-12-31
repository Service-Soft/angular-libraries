import { Component, computed, inject, input, InputSignal, LOCALE_ID, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingDayUtilities, E_BILANZ_CONFIG, EBilanzCommonLabels } from '@service-soft/ngx-bookkeeping/api';
import { CalloutComponent } from '@service-soft/ui/callout';
import { EBilanzFilingKind, EBilanzFilingModel, EBilanzStateModel } from 'zibri-contract';

import { EBilanzPhase } from './e-bilanz-phase.type';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * What the E-Bilanz says above the steps of filing it: that it was prepared before the books changed, or that a filed
 * one is being corrected, and how it was filed, with how to correct it once it is. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-notices',
    templateUrl: './e-bilanz-notices.component.html',
    imports: [CalloutComponent],
    // the notices are items of the grid of the filing.
    host: { class: 'contents' }
})
export class EBilanzNoticesComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The E-Bilanz of the fiscal year.
     */
    readonly state: InputSignal<EBilanzStateModel> = input.required<EBilanzStateModel>();

    /**
     * The texts of the E-Bilanz.
     */
    protected readonly labels: EBilanzCommonLabels = inject(E_BILANZ_CONFIG).labels.common;

    /**
     * How far the E-Bilanz is filed.
     */
    protected readonly phase: Signal<EBilanzPhase> = computed(() => EBilanzViewUtilities.resolvePhase(this.state()));

    /**
     * How the E-Bilanz was filed, or undefined while it isn't.
     */
    protected readonly filedSummary: Signal<string | undefined> = computed(() => {
        const filing: EBilanzFilingModel | undefined = EBilanzViewUtilities.findFiling(this.state());
        if (filing == undefined) {
            return undefined;
        }
        const moment: string = BookkeepingDayUtilities.formatMoment(new Date(filing.createdAt), this.config.dateFormat, this.locale);
        if (filing.kind === EBilanzFilingKind.TRANSMISSION) {
            return this.labels.transmittedSummary(moment, filing.ticket ?? '');
        }
        // the day the user said it was filed, else, for one recorded without, when it was recorded
        return filing.filedAt == undefined
            ? this.labels.manuallyFiledSummary(moment)
            : this.labels.manuallyFiledOnSummary(
                BookkeepingDayUtilities.format(new Date(filing.filedAt), this.config.dateFormat, this.locale)
            );
    });
}