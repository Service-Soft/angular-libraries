import { Component, inject, input, InputSignal, model, ModelSignal } from '@angular/core';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { InputChipsComponent } from '@service-soft/ui/input-chips';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { ZIBRI_SERVICE_ACCOUNT_LIMITS } from 'zibri-contract';

import { ServiceAccountsConfig } from './service-accounts-config.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';

/**
 * The values of the form adding a key to a service account.
 */
@Component({
    selector: 'ngx-service-account-api-key-inputs',
    templateUrl: './service-account-api-key-inputs.component.html',
    imports: [InputBooleanComponent, InputChipsComponent, InputDateComponent, InputStringComponent],
    host: { class: 'contents' }
})
export class ServiceAccountApiKeyInputsComponent {
    /**
     * The config of the service accounts, with the permissions to choose from.
     */
    protected readonly config: ServiceAccountsConfig = inject(SERVICE_ACCOUNTS_CONFIG);

    /**
     * The longest values the api takes.
     */
    protected readonly limits: typeof ZIBRI_SERVICE_ACCOUNT_LIMITS = ZIBRI_SERVICE_ACCOUNT_LIMITS;

    /**
     * Whether the user acts in a tenant, which a key can be bound to.
     */
    readonly actsInTenant: InputSignal<boolean> = input.required<boolean>();

    /**
     * The first day a key can expire at the end of.
     */
    readonly today: InputSignal<Date> = input.required<Date>();

    /**
     * The name of the key.
     */
    readonly name: ModelSignal<string> = model.required<string>();

    /**
     * The day the key stops working at the end of, or undefined for one that works until it is revoked.
     */
    readonly expiresOn: ModelSignal<Date | undefined> = model<Date | undefined>(undefined);

    /**
     * The permissions of the key.
     */
    readonly permissions: ModelSignal<string[]> = model.required<string[]>();

    /**
     * Whether the key acts only in the tenant the user acts in.
     */
    readonly bindToTenant: ModelSignal<boolean> = model.required<boolean>();

    /**
     * Whether the key is only exchanged for tokens bound to a DPoP key.
     */
    readonly requireDpop: ModelSignal<boolean> = model.required<boolean>();
}