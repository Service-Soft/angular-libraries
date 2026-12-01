import { Component, inject, input, InputSignal, model, ModelSignal, output, OutputEmitterRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROJECTS_CONFIG, ProjectsConfig, ProjectTaskLabels } from '@service-soft/ngx-projects/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LinkComponent } from '@service-soft/ui/link';
import { ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

import { TaskLinkView } from './task-link-view.model';

/**
 * The sub-tasks of a task, each linking to its details, and for an editor the form that adds one. Only used by the
 * task.
 */
@Component({
    selector: 'ngx-task-subtasks',
    templateUrl: './task-subtasks.component.html',
    imports: [ButtonComponent, FormComponent, HeadingComponent, InputStringComponent, LinkComponent, RouterLink],
    host: { class: 'contents' }
})
export class TaskSubtasksComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The tasks that are a part of the task.
     */
    readonly subtasks: InputSignal<TaskLinkView[]> = input.required<TaskLinkView[]>();

    /**
     * Whether the user adds sub-tasks.
     */
    readonly editable: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of the heading of the sub-tasks.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The title of the sub-task to add.
     */
    readonly title: ModelSignal<string> = model.required<string>();

    /**
     * Emits once the user submits the sub-task to add.
     */
    readonly add: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the task.
     */
    protected readonly labels: ProjectTaskLabels = this.config.labels.task;

    /**
     * The longest title.
     */
    protected readonly titleMaxLength: number = ZIBRI_PROJECTS_LIMITS.TITLE_MAX_LENGTH;
}