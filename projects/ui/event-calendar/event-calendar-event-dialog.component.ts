import { Component, inject } from '@angular/core';
import { ButtonComponent } from '@service-soft/ui/button';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';

import { EventCalendarConfig } from './event-calendar-config.model';
import { EVENT_CALENDAR_CONFIG } from './event-calendar-config.provider';
import { EventCalendarEntry } from './event-calendar-entry.model';
import { EventCalendarEventComponent } from './event-calendar-event.component';

/**
 * The details of an event of ui-event-calendar in a dialog, opened with the DialogService when its title in a day of
 * the month is clicked. Its title names the dialog, a button closes it.
 */
@Component({
    selector: 'ui-event-calendar-event-dialog',
    templateUrl: './event-calendar-event-dialog.component.html',
    imports: [ButtonComponent, EventCalendarEventComponent]
})
export class EventCalendarEventDialogComponent {
    /**
     * The event, as the day shows it.
     */
    protected readonly entry: EventCalendarEntry = inject<EventCalendarEntry>(DIALOG_DATA);

    /**
     * The dialog, to close it.
     */
    protected readonly dialogRef: DialogRef = inject(DialogRef);

    /**
     * The text of the button that closes it.
     */
    protected readonly labels: EventCalendarConfig = inject(EVENT_CALENDAR_CONFIG);
}