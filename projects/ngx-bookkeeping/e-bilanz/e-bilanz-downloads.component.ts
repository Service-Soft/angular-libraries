import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, E_BILANZ_CONFIG, EBilanzFilingLabels } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { EBilanzExporterModel } from 'zibri-contract';

import { EBilanzActionReasonComponent } from './e-bilanz-action-reason.component';
import { EBilanzActionView } from './e-bilanz-action-view.model';
import { EBilanzExporterView } from './e-bilanz-exporter-view.model';

/**
 * The buttons that download the latest preparation of an E-Bilanz, one for each exporter of the api, which emit the
 * exporter on `chosen`. Without an exporter, a single disabled button says why. Only used by the last step of filing.
 */
@Component({
    selector: 'ngx-e-bilanz-downloads',
    templateUrl: './e-bilanz-downloads.component.html',
    imports: [ButtonComponent, EBilanzActionReasonComponent],
    host: { class: 'grid gap-1' }
})
export class EBilanzDownloadsComponent {
    /**
     * The exporters of the api, each with its button.
     */
    readonly exporters: InputSignal<EBilanzExporterView[]> = input.required<EBilanzExporterView[]>();

    /**
     * Whether the downloads are disabled, and why.
     */
    readonly action: InputSignal<EBilanzActionView> = input.required<EBilanzActionView>();

    /**
     * Whether the last download failed.
     */
    readonly failed: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits the exporter the user chose to download with.
     */
    readonly chosen: OutputEmitterRef<EBilanzExporterModel> = output<EBilanzExporterModel>();

    /**
     * The texts of filing the E-Bilanz.
     */
    protected readonly labels: EBilanzFilingLabels = inject(E_BILANZ_CONFIG).labels.filing;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = inject(BOOKKEEPING_CONFIG).labels.common;
}