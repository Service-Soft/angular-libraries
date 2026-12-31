import { Component } from '@angular/core';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { ProjectWeekdaysComponent } from '@service-soft/ngx-projects/api';

import { RecurringTaskRecurrence } from './recurring-task-recurrence.entity';

/**
 * The field of the weekdays of a weekly recurrence, `@Property.custom` of its `weekdays`: a checkbox for each weekday,
 * from Monday, named in the language of the app. Only used by the form of the recurring tasks.
 */
@Component({
    selector: 'ngx-recurring-task-weekdays-field',
    templateUrl: './recurring-task-weekdays-field.component.html',
    imports: [ProjectWeekdaysComponent],
    host: { class: 'block' }
})
export class RecurringTaskWeekdaysFieldComponent extends BaseEntityFieldDirective<RecurringTaskRecurrence, number[]> {}