import { Component, inject, input, InputSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROJECTS_CONFIG, ProjectBoardLabels, ProjectLabelsComponent, ProjectsConfig } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { LinkComponent } from '@service-soft/ui/link';

import { TaskCardView } from './task-card-view.model';

/**
 * The card of a task on the board: its title, which links to the details of the task, the task it is a part of, its
 * due date, whether it is overdue, the names of whom it is assigned to and its labels. Only used by the board.
 */
@Component({
    selector: 'ngx-project-task-card',
    templateUrl: './project-task-card.component.html',
    imports: [BadgeComponent, LinkComponent, ProjectLabelsComponent, RouterLink],
    host: { class: 'grid gap-1' }
})
export class ProjectTaskCardComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The task as its card shows it.
     */
    readonly task: InputSignal<TaskCardView> = input.required<TaskCardView>();

    /**
     * The texts of the board.
     */
    protected readonly labels: ProjectBoardLabels = this.config.labels.board;
}