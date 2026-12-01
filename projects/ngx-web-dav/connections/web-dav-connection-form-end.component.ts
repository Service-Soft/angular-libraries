import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { WEB_DAV_CONFIG, WebDavConnectionsLabels } from '@service-soft/ngx-web-dav/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';

/**
 * The end of a form of the WebDavConnectionsComponent: why the api refused it, what it waits for, and its buttons.
 */
@Component({
    selector: 'ngx-web-dav-connection-form-end',
    templateUrl: './web-dav-connection-form-end.component.html',
    imports: [ButtonComponent, CalloutComponent],
    host: { class: 'contents' }
})
export class WebDavConnectionFormEndComponent {
    /**
     * The texts of the connections.
     */
    protected readonly labels: WebDavConnectionsLabels = inject(WEB_DAV_CONFIG).labels.connections;

    /**
     * Why the api refused the form, one paragraph each, or none.
     */
    readonly error: InputSignal<string[]> = input.required<string[]>();

    /**
     * Whether the form waits for the api, which tests the connection.
     */
    readonly saving: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits when the user closes the form without saving it.
     */
    readonly cancelled: OutputEmitterRef<void> = output<void>();
}