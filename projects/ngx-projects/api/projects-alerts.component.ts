import { Component, inject, input, InputSignal } from '@angular/core';

import { ProjectsCommonLabels } from './projects-common-labels.model';
import { ProjectsConfig } from './projects-config.model';
import { PROJECTS_CONFIG } from './projects-config.provider';

/**
 * The alert of a view of the projects that what it shows couldn't be loaded, only while it applies. Used by the views
 * of the projects; the changes the api refuses go to the ErrorHandler of the app.
 */
@Component({
    selector: 'ngx-projects-alerts',
    templateUrl: './projects-alerts.component.html',
    host: { class: 'contents' }
})
export class ProjectsAlertsComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * Whether what the view shows couldn't be loaded.
     */
    readonly loadingFailed: InputSignal<boolean> = input(false);

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: ProjectsCommonLabels = this.config.labels.common;
}