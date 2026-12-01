import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { ServiceAccountApiKeyModel } from 'zibri-contract';

import { ServiceAccountApiKeyRow } from './service-account-api-key-row.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The keys of a service account, with their permissions, where they act and when they expire, never their secret.
 */
@Component({
    selector: 'ngx-service-account-api-keys',
    templateUrl: './service-account-api-keys.component.html',
    imports: [ButtonComponent, HeadingComponent],
    host: { class: 'contents' }
})
export class ServiceAccountApiKeysComponent {
    /**
     * The texts.
     */
    protected readonly labels: ServiceAccountsLabels = inject(SERVICE_ACCOUNTS_CONFIG).labels;

    /**
     * The keys, oldest first.
     */
    readonly apiKeys: InputSignal<ServiceAccountApiKeyRow[]> = input.required<ServiceAccountApiKeyRow[]>();

    /**
     * Whether the user revokes keys.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of the heading of the keys.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * Emits the key the user wants to revoke.
     */
    readonly revokeRequested: OutputEmitterRef<ServiceAccountApiKeyModel> = output<ServiceAccountApiKeyModel>();
}