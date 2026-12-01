import { Component, inject, input, InputSignal } from '@angular/core';
import { CalloutComponent } from '@service-soft/ui/callout';

import { ProjectsCommonLabels } from './projects-common-labels.model';
import { ProjectsConfig } from './projects-config.model';
import { PROJECTS_CONFIG } from './projects-config.provider';

/**
 * The alerts of a view of the projects: that what it shows couldn't be loaded, and why the api refused the last change,
 * its paragraphs one per line. Each shows only while it applies. Used by the views of the projects.
 */
@Component({
    selector: 'ngx-projects-alerts',
    templateUrl: './projects-alerts.component.html',
    imports: [CalloutComponent],
    host: { class: 'contents' }
})
export class ProjectsAlertsComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * Whether what the view shows couldn't be loaded.
     */
    readonly loadingFailed: InputSignal<boolean> = input(false);

    /**
     * Why the api refused the last change, its paragraphs one per line, or undefined.
     */
    readonly error: InputSignal<string | undefined> = input<string>();

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: ProjectsCommonLabels = this.config.labels.common;
}