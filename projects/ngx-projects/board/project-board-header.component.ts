import { Component, inject, input, InputSignal } from '@angular/core';
import { PROJECTS_CONFIG, ProjectBoardLabels, ProjectsCommonLabels, ProjectsConfig } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { CalloutComponent } from '@service-soft/ui/callout';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { ProjectModel } from 'zibri-contract';

/**
 * The heading of the board with the name of its project, and for an archived project a badge and a hint that it is
 * only read. Only used by the board.
 */
@Component({
    selector: 'ngx-project-board-header',
    templateUrl: './project-board-header.component.html',
    imports: [BadgeComponent, CalloutComponent, HeadingComponent],
    host: { class: 'contents' }
})
export class ProjectBoardHeaderComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The project of the board.
     */
    readonly project: InputSignal<ProjectModel> = input.required<ProjectModel>();

    /**
     * The texts of the board.
     */
    protected readonly labels: ProjectBoardLabels = this.config.labels.board;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: ProjectsCommonLabels = this.config.labels.common;

    /**
     * The level of the heading.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;
}