import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input, InputSignal, output, OutputEmitterRef, TemplateRef } from '@angular/core';
import { WEB_DAV_CONFIG, WebDavConnectionsLabels } from '@service-soft/ngx-web-dav/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { TenantWebDavConnectionModel } from 'zibri-contract';

import { WebDavConnectionRow } from './web-dav-connection-row.model';
import { WebDavConnectionToggle } from './web-dav-connection-toggle.model';

/**
 * What the forms of a connection get.
 */
type WebDavConnectionFormContext = {
    /**
     * The connection the form changes.
     */
    $implicit: TenantWebDavConnectionModel
};

/**
 * The connections of the WebDavConnectionsComponent with their buttons and the form that shows below one, or the text
 * that there are none.
 */
@Component({
    selector: 'ngx-web-dav-connection-list',
    templateUrl: './web-dav-connection-list.component.html',
    imports: [ButtonComponent, HeadingComponent, NgTemplateOutlet],
    host: { class: 'contents' }
})
export class WebDavConnectionListComponent {
    /**
     * The texts of the connections.
     */
    protected readonly labels: WebDavConnectionsLabels = inject(WEB_DAV_CONFIG).labels.connections;

    /**
     * The connections.
     */
    readonly rows: InputSignal<WebDavConnectionRow[]> = input.required<WebDavConnectionRow[]>();

    /**
     * Whether the list says there are no connections, once they loaded.
     */
    readonly empty: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user changes and deletes connections.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of the headings of the connections.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The form changing a connection.
     */
    readonly editForm: InputSignal<TemplateRef<WebDavConnectionFormContext>> = input.required<TemplateRef<WebDavConnectionFormContext>>();

    /**
     * The form setting a new password of a connection.
     */
    readonly passwordForm: InputSignal<TemplateRef<WebDavConnectionFormContext>>
        = input.required<TemplateRef<WebDavConnectionFormContext>>();

    /**
     * Emits when the user shows or hides the form changing a connection.
     */
    readonly editToggled: OutputEmitterRef<WebDavConnectionToggle> = output<WebDavConnectionToggle>();

    /**
     * Emits when the user shows or hides the form setting a new password of a connection.
     */
    readonly passwordToggled: OutputEmitterRef<WebDavConnectionToggle> = output<WebDavConnectionToggle>();

    /**
     * Emits the connection the user wants to delete.
     */
    readonly deleteRequested: OutputEmitterRef<TenantWebDavConnectionModel> = output<TenantWebDavConnectionModel>();
}