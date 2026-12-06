import { Component, computed, inject, input, InputSignal, model, ModelSignal, Signal } from '@angular/core';
import { InputChipsComponent } from '@service-soft/ui/input-chips';

import { ServiceAccountsConfig } from './service-accounts-config.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';

/**
 * The roles of a service account, which the form creating one and the one changing its roles share.
 */
@Component({
    selector: 'ngx-service-account-role-inputs',
    templateUrl: './service-account-role-inputs.component.html',
    imports: [InputChipsComponent],
    host: { class: 'contents' }
})
export class ServiceAccountRoleInputsComponent {
    /**
     * The config of the service accounts, with the roles to choose from.
     */
    protected readonly config: ServiceAccountsConfig = inject(SERVICE_ACCOUNTS_CONFIG);

    /**
     * Whether the roles in the tenant are offered.
     */
    readonly offersTenantRoles: InputSignal<boolean> = input.required<boolean>();

    /**
     * The platform roles.
     */
    readonly roles: ModelSignal<string[]> = model.required<string[]>();

    /**
     * The roles in the tenant.
     */
    readonly tenantRoles: ModelSignal<string[]> = model.required<string[]>();

    /**
     * Whether only one of the two fields shows, which then spans the row of the form.
     */
    protected readonly showsOneField: Signal<boolean> = computed(() => !this.config.roles.length || !this.offersTenantRoles());
}