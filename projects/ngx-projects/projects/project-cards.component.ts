import { Component, inject, input, InputSignal } from '@angular/core';
import { PROJECTS_CONFIG, ProjectsTreeLabels } from '@service-soft/ngx-projects/api';
import { HeadingLevel } from '@service-soft/ui/heading';
import { ProjectModel } from 'zibri-contract';

import { ProjectActionsService } from './project-actions.service';
import { ProjectCardView } from './project-card-view.model';
import { ProjectCardComponent } from './project-card.component';
import { ProjectMenuComponent } from './project-menu.component';

/**
 * Cards of projects, each with the menu of its project, and with a parent a last one that creates a project below it.
 * Only used inside the projects, which provide what the menus do.
 */
@Component({
    selector: 'ngx-project-cards',
    templateUrl: './project-cards.component.html',
    imports: [ProjectCardComponent, ProjectMenuComponent],
    host: { class: 'block' }
})
export class ProjectCardsComponent {
    /**
     * The cards.
     */
    readonly cards: InputSignal<ProjectCardView[]> = input.required<ProjectCardView[]>();

    /**
     * The level of the headings of the cards.
     */
    readonly level: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The project the cards are below, which the last card creates a project below, or undefined for none.
     */
    readonly parent: InputSignal<ProjectModel | undefined> = input<ProjectModel>();

    /**
     * Whether the user creates projects.
     */
    readonly canWrite: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user archives projects and brings them back.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * What the menus do.
     */
    protected readonly actions: ProjectActionsService = inject(ProjectActionsService);

    /**
     * The texts of the projects.
     */
    protected readonly labels: ProjectsTreeLabels = inject(PROJECTS_CONFIG).labels.projects;
}