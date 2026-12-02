import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { E_BILANZ_CONFIG, EBilanzAccountMappingsLabels } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';

import { EBilanzUnmappedAccountView } from './e-bilanz-unmapped-account-view.model';

/**
 * The accounts the findings say need a position, each with its balance and what the finding says, and with
 * `canManage` a button that maps it, which emits the id of the account on `chosen`. Only used by the account mappings
 * of the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-unmapped-accounts',
    templateUrl: './e-bilanz-unmapped-accounts.component.html',
    imports: [ButtonComponent, HeadingComponent],
    // its heading and its list are items of the grid of the account mappings.
    host: { class: 'contents' }
})
export class EBilanzUnmappedAccountsComponent {
    /**
     * The accounts.
     */
    readonly accounts: InputSignal<EBilanzUnmappedAccountView[]> = input.required<EBilanzUnmappedAccountView[]>();

    /**
     * Whether the user may map accounts.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether a mapping is being saved or removed, while which the buttons wait.
     */
    readonly sending: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * Emits the id of the account the user chose to map.
     */
    readonly chosen: OutputEmitterRef<string> = output<string>();

    /**
     * The texts of the account mappings.
     */
    protected readonly labels: EBilanzAccountMappingsLabels = inject(E_BILANZ_CONFIG).labels.accountMappings;
}