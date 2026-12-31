import { Component } from '@angular/core';

/**
 * What stands at the end of the heading of a ui-section, like a link to all of its items or a button:
 * `<ui-section heading="Treatments"><ui-section-actions><a ui-link routerLink="/treatments">All treatments</a></ui-section-actions>…</ui-section>`.
 * It moves below the heading where both don't fit beside each other, and below it in a centered section. A section
 * without a heading has no header to put it in.
 */
@Component({
    selector: 'ui-section-actions',
    templateUrl: './section-actions.component.html',
    host: {
        class: 'flex flex-wrap items-center gap-3'
    }
})
export class SectionActionsComponent {}