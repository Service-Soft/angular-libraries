import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, E_BILANZ_CONFIG, EBilanzAccountMappingsLabels } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';
import { EBilanzAccountMappingModel } from 'zibri-contract';

import { EBilanzMappingView } from './e-bilanz-mapping-view.model';

/**
 * The accounts mapped to a position of their own as a table, and with `canManage` the buttons that change a mapping,
 * which emits it on `editChosen`, and that remove it, which emits it on `removeChosen`. Only used by the account
 * mappings of the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-mappings-table',
    templateUrl: './e-bilanz-mappings-table.component.html',
    imports: [ButtonComponent, ScrollRegionDirective],
    // the table scrolls sideways where it is narrow, which it only does as the item of the grid itself.
    host: { class: 'contents' }
})
export class EBilanzMappingsTableComponent {
    /**
     * The mapped accounts, by number.
     */
    readonly views: InputSignal<EBilanzMappingView[]> = input.required<EBilanzMappingView[]>();

    /**
     * Whether the user may change the mappings.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether a mapping is being saved or removed, while which the buttons wait.
     */
    readonly sending: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits the mapping the user chose to change.
     */
    readonly editChosen: OutputEmitterRef<EBilanzAccountMappingModel> = output<EBilanzAccountMappingModel>();

    /**
     * Emits the mapping the user chose to remove.
     */
    readonly removeChosen: OutputEmitterRef<EBilanzAccountMappingModel> = output<EBilanzAccountMappingModel>();

    /**
     * The texts of the account mappings.
     */
    protected readonly labels: EBilanzAccountMappingsLabels = inject(E_BILANZ_CONFIG).labels.accountMappings;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = inject(BOOKKEEPING_CONFIG).labels.common;
}