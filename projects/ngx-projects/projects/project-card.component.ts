import { Component, computed, inject, input, InputSignal, LOCALE_ID, Signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROJECTS_CONFIG, ProjectDayUtilities, ProjectsConfig, ProjectsTreeLabels } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { CardComponent } from '@service-soft/ui/card';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { LinkComponent } from '@service-soft/ui/link';

import { ProjectCardView } from './project-card-view.model';

/**
 * A project as a card of the projects: its name linking to its board, its description cut off after two lines, what is
 * open on it and the projects below it, who it is shared with, and the projects directly below it as rows. What goes
 * inside, like the menu of the project, shows beside its name. Only used by the projects.
 */
@Component({
    selector: 'ngx-project-card',
    templateUrl: './project-card.component.html',
    imports: [BadgeComponent, CardComponent, HeadingComponent, LinkComponent, RouterLink],
    host: { class: 'block' }
})
export class ProjectCardComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The project as a card.
     */
    readonly card: InputSignal<ProjectCardView> = input.required<ProjectCardView>();

    /**
     * The level of the heading of the card, its name.
     */
    readonly level: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The texts of the projects.
     */
    protected readonly labels: ProjectsTreeLabels = this.config.labels.projects;

    /**
     * When the next task is due, or that none is, or undefined when some are overdue and none other is due.
     */
    protected readonly nextDue: Signal<string | undefined> = computed(() => {
        const card: ProjectCardView = this.card();
        if (card.nextDueDay != undefined) {
            return this.labels.nextDue(ProjectDayUtilities.formatDay(card.nextDueDay, this.config.dateFormat, this.locale));
        }
        // beside the overdue badge, "nothing due" would read as if the overdue ones weren't due either
        return card.overdueTaskCount ? undefined : this.labels.nothingDue;
    });
}