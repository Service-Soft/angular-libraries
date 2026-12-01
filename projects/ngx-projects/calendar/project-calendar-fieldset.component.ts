import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChild, inject, input, InputSignal, model, ModelSignal, Signal, TemplateRef } from '@angular/core';
import { PROJECTS_CONFIG, ProjectCalendarLabels, ProjectsConfig } from '@service-soft/ngx-projects/api';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';

/**
 * A value of the working calendar in the form: a checkbox that takes it from above, with the value from above as its
 * hint, and the inputs of the projected template, which only show while it isn't taken from above. Only used by the
 * calendar.
 */
@Component({
    selector: 'ngx-project-calendar-fieldset',
    templateUrl: './project-calendar-fieldset.component.html',
    imports: [InputBooleanComponent, NgTemplateOutlet],
    host: { class: 'contents' }
})
export class ProjectCalendarFieldsetComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * What the value is.
     */
    readonly legend: InputSignal<string> = input.required<string>();

    /**
     * The name of the checkbox.
     */
    readonly name: InputSignal<string> = input.required<string>();

    /**
     * The value from above, as it shows next to the checkbox.
     */
    readonly hint: InputSignal<string> = input.required<string>();

    /**
     * Whether the value is taken from above.
     */
    readonly inherit: ModelSignal<boolean> = model.required<boolean>();

    /**
     * The texts of the calendar.
     */
    protected readonly labels: ProjectCalendarLabels = this.config.labels.calendar;

    /**
     * The inputs of the value set here.
     */
    protected readonly content: Signal<TemplateRef<unknown>> = contentChild.required(TemplateRef);
}