import { Component, inject, input, InputSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROJECTS_CONFIG, ProjectLabelsComponent, ProjectLabelView, ProjectsConfig, ProjectTaskLabels } from '@service-soft/ngx-projects/api';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { LinkComponent } from '@service-soft/ui/link';
import { MarkdownComponent } from '@service-soft/ui/markdown';

import { TaskLinkView } from './task-link-view.model';

/**
 * The details of a task as they show while it isn't changed: its column, its due date, whom it is assigned to, its
 * labels, the task it is a part of and its description as markdown. Only used by the task.
 */
@Component({
    selector: 'ngx-task-details',
    templateUrl: './task-details.component.html',
    imports: [HeadingComponent, LinkComponent, MarkdownComponent, ProjectLabelsComponent, RouterLink],
    host: { class: 'contents' }
})
export class TaskDetailsComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The name of the column of the task.
     */
    readonly columnName: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * The day the task is due on, like `2027-03-01`, or undefined without one.
     */
    readonly dueDay: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * The day the task is due on as it shows, or undefined without one.
     */
    readonly due: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * Whom the task is assigned to, by name, or undefined for nobody.
     */
    readonly assignees: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * The labels of the task.
     */
    readonly taskLabels: InputSignal<ProjectLabelView[]> = input.required<ProjectLabelView[]>();

    /**
     * The task the task is a part of, or undefined.
     */
    readonly parent: InputSignal<TaskLinkView | undefined> = input.required<TaskLinkView | undefined>();

    /**
     * What is to be done, as markdown, or nothing.
     */
    readonly description: InputSignal<string | null | undefined> = input.required<string | null | undefined>();

    /**
     * The level of the heading of the description.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The texts of the task.
     */
    protected readonly labels: ProjectTaskLabels = this.config.labels.task;
}