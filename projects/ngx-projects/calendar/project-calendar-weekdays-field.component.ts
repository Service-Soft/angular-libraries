import { Component } from '@angular/core';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { ProjectWeekdaysComponent } from '@service-soft/ngx-projects/api';

import { ProjectWorkingCalendar } from './project-working-calendar.entity';

/**
 * The field of the working weekdays of a calendar, `@Property.custom` of its `workingWeekdays`: a checkbox for each
 * weekday, from Monday, named in the language of the app, which only show while they are taken from above. Only used
 * by the form of the working calendar.
 */
@Component({
    selector: 'ngx-project-calendar-weekdays-field',
    templateUrl: './project-calendar-weekdays-field.component.html',
    imports: [ProjectWeekdaysComponent],
    host: { class: 'block' }
})
export class ProjectCalendarWeekdaysFieldComponent extends BaseEntityFieldDirective<ProjectWorkingCalendar, number[]> {}