import { Component, computed, inject, input, InputSignal, Signal } from '@angular/core';
import { ProjectsTreeLabels, ProjectsViewDirective } from '@service-soft/ngx-projects/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent } from '@service-soft/ui/heading';

import { ProjectActionsService } from './project-actions.service';
import { ProjectCardsComponent } from './project-cards.component';
import { SubProjectsView } from './sub-projects-view.model';

/**
 * The page of the projects directly below a project, as cards, with a button that creates one below it. Only used
 * inside the projects, which load them and provide what the menus do.
 */
@Component({
    selector: 'ngx-project-sub-projects',
    templateUrl: './project-sub-projects.component.html',
    imports: [ButtonComponent, EmptyStateComponent, HeadingComponent, ProjectCardsComponent],
    host: { class: 'grid gap-6' }
})
export class ProjectSubProjectsComponent extends ProjectsViewDirective {
    /**
     * The project with the cards below it, or undefined while it isn't loaded.
     */
    readonly view: InputSignal<SubProjectsView | undefined> = input.required<SubProjectsView | undefined>();

    /**
     * Whether the user creates projects.
     */
    readonly canWrite: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user archives projects and brings them back.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * What the button and the menus do.
     */
    protected readonly actions: ProjectActionsService = inject(ProjectActionsService);

    /**
     * The texts of the projects.
     */
    protected readonly labels: ProjectsTreeLabels = this.config.labels.projects;

    /**
     * Whether the user creates a project below it, which an archived project takes none.
     */
    protected readonly canCreate: Signal<boolean> = computed(() => this.canWrite() && this.view()?.parent.archivedAt == undefined);
}