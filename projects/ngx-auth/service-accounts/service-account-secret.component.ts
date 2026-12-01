import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';

import { ServiceAccountSecret } from './service-account-secret.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The key that was just created for a service account, which shows once, with a button that copies it.
 */
@Component({
    selector: 'ngx-service-account-secret',
    templateUrl: './service-account-secret.component.html',
    imports: [ButtonComponent, CalloutComponent],
    host: { class: 'contents' }
})
export class ServiceAccountSecretComponent {
    /**
     * The texts.
     */
    protected readonly labels: ServiceAccountsLabels = inject(SERVICE_ACCOUNTS_CONFIG).labels;

    /**
     * The key, or undefined to show nothing.
     */
    readonly secret: InputSignal<ServiceAccountSecret | undefined> = input.required<ServiceAccountSecret | undefined>();

    /**
     * Why the key couldn't be copied, or undefined.
     */
    readonly copyError: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * Emits when the user wants to copy the key.
     */
    readonly copyRequested: OutputEmitterRef<void> = output<void>();

    /**
     * Emits when the user is done with the key.
     */
    readonly dismissed: OutputEmitterRef<void> = output<void>();
}