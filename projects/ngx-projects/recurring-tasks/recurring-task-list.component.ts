import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { PROJECTS_CONFIG, ProjectsCommonLabels, ProjectsConfig, RecurringTasksLabels } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { RecurringTaskModel } from 'zibri-contract';

import { RecurringTaskView } from './recurring-task-view.model';

/**
 * The list of the recurring tasks of a project: each with its title, whether it is paused, when it is due in words
 * and from and until when, and for an editor the buttons that change, pause, resume and delete it. Says when there is
 * none. Only used by the recurring tasks.
 */
@Component({
    selector: 'ngx-recurring-task-list',
    templateUrl: './recurring-task-list.component.html',
    imports: [BadgeComponent, ButtonComponent],
    host: { class: 'contents' }
})
export class RecurringTaskListComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The recurring tasks, by title.
     */
    readonly rows: InputSignal<RecurringTaskView[]> = input.required<RecurringTaskView[]>();

    /**
     * Whether the recurring tasks loaded, so that no row means there is none.
     */
    readonly loaded: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user writes recurring tasks.
     */
    readonly editable: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits the recurring task the user changes.
     */
    readonly edit: OutputEmitterRef<RecurringTaskModel> = output<RecurringTaskModel>();

    /**
     * Emits the recurring task the user pauses, or resumes.
     */
    readonly togglePaused: OutputEmitterRef<RecurringTaskView> = output<RecurringTaskView>();

    /**
     * Emits the recurring task the user deletes.
     */
    readonly remove: OutputEmitterRef<RecurringTaskView> = output<RecurringTaskView>();

    /**
     * The texts of the recurring tasks.
     */
    protected readonly labels: RecurringTasksLabels = this.config.labels.recurringTasks;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: ProjectsCommonLabels = this.config.labels.common;
}