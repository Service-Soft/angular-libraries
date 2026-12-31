import { Component, inject, input, InputSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProjectsTreeLabels, ProjectsViewDirective } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { HeadingComponent } from '@service-soft/ui/heading';
import { LinkComponent } from '@service-soft/ui/link';

import { ProjectActionsService } from './project-actions.service';
import { ProjectCardsComponent } from './project-cards.component';
import { ProjectMenuComponent } from './project-menu.component';
import { ProjectSectionView } from './project-section-view.model';

/**
 * The sections of the projects: the cards of the projects at the top without any below them, then a section headed by
 * each other one at the top, with the cards of the projects directly below it. Only used inside the projects, which
 * provide what the menus do.
 */
@Component({
    selector: 'ngx-project-sections',
    templateUrl: './project-sections.component.html',
    imports: [BadgeComponent, HeadingComponent, LinkComponent, ProjectCardsComponent, ProjectMenuComponent, RouterLink],
    host: { class: 'grid gap-8' }
})
export class ProjectSectionsComponent extends ProjectsViewDirective {
    /**
     * The sections.
     */
    readonly sections: InputSignal<ProjectSectionView[]> = input.required<ProjectSectionView[]>();

    /**
     * Whether the projects are active, which each section offers to create a project below.
     */
    readonly active: InputSignal<boolean> = input.required<boolean>();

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
    protected readonly labels: ProjectsTreeLabels = this.config.labels.projects;
}