import { Component, inject, input, InputSignal } from '@angular/core';
import { PROJECTS_CONFIG, ProjectCalendarLabels, ProjectsConfig } from '@service-soft/ngx-projects/api';

import { ProjectCalendarValueView } from './project-calendar-value-view.model';

/**
 * The values of a working calendar as they show to a user who reads them, each with whether it is taken from above.
 * Only used by the calendar.
 */
@Component({
    selector: 'ngx-project-calendar-values',
    templateUrl: './project-calendar-values.component.html',
    host: { class: 'contents' }
})
export class ProjectCalendarValuesComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The values.
     */
    readonly values: InputSignal<ProjectCalendarValueView[]> = input.required<ProjectCalendarValueView[]>();

    /**
     * The texts of the calendar.
     */
    protected readonly labels: ProjectCalendarLabels = this.config.labels.calendar;
}