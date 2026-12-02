import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';

import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The end of a form of the ServiceAccountsComponent: why the api refused it, and its buttons.
 */
@Component({
    selector: 'ngx-service-accounts-form-end',
    templateUrl: './service-accounts-form-end.component.html',
    imports: [ButtonComponent, CalloutComponent],
    host: { class: 'contents' }
})
export class ServiceAccountsFormEndComponent {
    /**
     * The texts.
     */
    protected readonly labels: ServiceAccountsLabels = inject(SERVICE_ACCOUNTS_CONFIG).labels;

    /**
     * Why the api refused the form, one paragraph each, or none.
     */
    readonly error: InputSignal<string[]> = input.required<string[]>();

    /**
     * Whether the form waits for the api, which disables saving it again.
     */
    readonly saving: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits when the user closes the form without saving it.
     */
    readonly cancelled: OutputEmitterRef<void> = output<void>();
}