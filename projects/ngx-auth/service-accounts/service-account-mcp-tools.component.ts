import { Component, inject, input, InputSignal } from '@angular/core';
import { BadgeComponent } from '@service-soft/ui/badge';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';

import { ServiceAccountMcpToolRow } from './service-account-mcp-tool-row.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The tools of the MCP server the roles of a service account open, and whether each reads or proposes changes.
 */
@Component({
    selector: 'ngx-service-account-mcp-tools',
    templateUrl: './service-account-mcp-tools.component.html',
    imports: [BadgeComponent, HeadingComponent],
    host: { class: 'contents' }
})
export class ServiceAccountMcpToolsComponent {
    /**
     * The texts.
     */
    protected readonly labels: ServiceAccountsLabels = inject(SERVICE_ACCOUNTS_CONFIG).labels;

    /**
     * The tools, or undefined while they load.
     */
    readonly tools: InputSignal<ServiceAccountMcpToolRow[] | undefined> = input.required<ServiceAccountMcpToolRow[] | undefined>();

    /**
     * Whether the tools couldn't be loaded.
     */
    readonly loadingFailed: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of the heading of the tools.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();
}