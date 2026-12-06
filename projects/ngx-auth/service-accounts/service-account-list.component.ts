import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input, InputSignal, output, OutputEmitterRef, TemplateRef } from '@angular/core';
import { HeadingLevel } from '@service-soft/ui/heading';
import { ServiceAccountModel } from 'zibri-contract';

import { ServiceAccountApiKeyRevocation } from './service-account-api-key-revocation.model';
import { ServiceAccountApiKeysComponent } from './service-account-api-keys.component';
import { ServiceAccountMcpToolsComponent } from './service-account-mcp-tools.component';
import { ServiceAccountRow } from './service-account-row.model';
import { ServiceAccountSecretComponent } from './service-account-secret.component';
import { ServiceAccountSummaryComponent } from './service-account-summary.component';
import { ServiceAccountToggle } from './service-account-toggle.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * What the forms of a service account get.
 */
type ServiceAccountFormContext = {
    /**
     * The service account the form changes.
     */
    $implicit: ServiceAccountModel
};

/**
 * The service accounts of the ServiceAccountsComponent, each with its form that shows, the key just created for it,
 * its keys and its tools, or the text that there are none.
 */
@Component({
    selector: 'ngx-service-account-list',
    templateUrl: './service-account-list.component.html',
    imports: [
        NgTemplateOutlet,
        ServiceAccountApiKeysComponent,
        ServiceAccountMcpToolsComponent,
        ServiceAccountSecretComponent,
        ServiceAccountSummaryComponent
    ],
    host: { class: 'contents' }
})
export class ServiceAccountListComponent {
    /**
     * The texts.
     */
    protected readonly labels: ServiceAccountsLabels = inject(SERVICE_ACCOUNTS_CONFIG).labels;

    /**
     * The service accounts.
     */
    readonly rows: InputSignal<ServiceAccountRow[]> = input.required<ServiceAccountRow[]>();

    /**
     * Whether the list says there are no service accounts, once they loaded.
     */
    readonly empty: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user changes service accounts and their keys.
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
     * Whether the tools of each service account show.
     */
    readonly showsMcpTools: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the tools couldn't be loaded.
     */
    readonly mcpToolsLoadingFailed: InputSignal<boolean> = input.required<boolean>();

    /**
     * Why the key that was just created couldn't be copied, or undefined.
     */
    readonly copyError: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * The level of the headings of the service accounts.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The level of the headings of the keys and the tools of a service account.
     */
    readonly subsectionLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The form changing the roles of a service account.
     */
    readonly rolesForm: InputSignal<TemplateRef<ServiceAccountFormContext>> = input.required<TemplateRef<ServiceAccountFormContext>>();

    /**
     * The form adding a key to a service account.
     */
    readonly apiKeyForm: InputSignal<TemplateRef<ServiceAccountFormContext>> = input.required<TemplateRef<ServiceAccountFormContext>>();

    /**
     * Emits when the user shows or hides the form changing the roles of a service account.
     */
    readonly rolesToggled: OutputEmitterRef<ServiceAccountToggle> = output<ServiceAccountToggle>();

    /**
     * Emits when the user shows or hides the form adding a key to a service account.
     */
    readonly apiKeyToggled: OutputEmitterRef<ServiceAccountToggle> = output<ServiceAccountToggle>();

    /**
     * Emits the service account the user wants to delete.
     */
    readonly deleteRequested: OutputEmitterRef<ServiceAccountModel> = output<ServiceAccountModel>();

    /**
     * Emits when the user wants to copy the key that was just created.
     */
    readonly copyRequested: OutputEmitterRef<void> = output<void>();

    /**
     * Emits the service account whose key that was just created the user is done with.
     */
    readonly secretDismissed: OutputEmitterRef<ServiceAccountRow> = output<ServiceAccountRow>();

    /**
     * Emits the key the user wants to revoke.
     */
    readonly revokeRequested: OutputEmitterRef<ServiceAccountApiKeyRevocation> = output<ServiceAccountApiKeyRevocation>();
}