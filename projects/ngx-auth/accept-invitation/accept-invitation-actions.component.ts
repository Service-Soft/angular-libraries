import { Component, ElementRef, input, InputSignal, Signal, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '@service-soft/ui/button';

import { AcceptInvitationActionView } from './accept-invitation-action-view.model';

/**
 * The links and buttons of the page of an invitation, of where it stands.
 */
@Component({
    selector: 'ngx-accept-invitation-actions',
    templateUrl: './accept-invitation-actions.component.html',
    imports: [ButtonComponent, RouterLink],
    host: {
        class: 'contents'
    }
})
export class AcceptInvitationActionsComponent {
    /**
     * The links and buttons.
     */
    readonly actions: InputSignal<AcceptInvitationActionView[]> = input.required<AcceptInvitationActionView[]>();

    /**
     * The elements of the links, which the page focuses once a request is answered.
     */
    // the elements, not the button components on them
    readonly links: Signal<readonly ElementRef<HTMLElement>[]> = viewChildren('actionLink', { read: ElementRef<HTMLElement> });
}