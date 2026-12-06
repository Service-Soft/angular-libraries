import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';

import { ServiceAccountRow } from './service-account-row.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The name and the roles of a service account, with the buttons that change it.
 */
@Component({
    selector: 'ngx-service-account-summary',
    templateUrl: './service-account-summary.component.html',
    imports: [ButtonComponent, HeadingComponent],
    host: { class: 'contents' }
})
export class ServiceAccountSummaryComponent {
    /**
     * The texts.
     */
    protected readonly labels: ServiceAccountsLabels = inject(SERVICE_ACCOUNTS_CONFIG).labels;

    /**
     * The service account.
     */
    readonly row: InputSignal<ServiceAccountRow> = input.required<ServiceAccountRow>();

    /**
     * Whether the user changes service accounts.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user acts in a tenant, whose roles then show.
     */
    readonly actsInTenant: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether there are roles to choose from, without which the roles can't be changed.
     */
    readonly offersRoles: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of the heading of the service account.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * Emits the click that shows or hides the form changing the roles.
     */
    readonly rolesToggled: OutputEmitterRef<Event> = output<Event>();

    /**
     * Emits the click that shows or hides the form adding a key.
     */
    readonly apiKeyToggled: OutputEmitterRef<Event> = output<Event>();

    /**
     * Emits when the user wants to delete the service account.
     */
    readonly deleteRequested: OutputEmitterRef<void> = output<void>();
}