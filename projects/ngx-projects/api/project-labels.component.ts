import { Component, input, InputSignal } from '@angular/core';
import { BadgeComponent } from '@service-soft/ui/badge';

import { ProjectLabelView } from './project-label-view.model';

/**
 * The labels of a task as a list of badges in their colors. Used by the views of the projects.
 */
@Component({
    selector: 'ngx-project-labels',
    templateUrl: './project-labels.component.html',
    imports: [BadgeComponent],
    host: { class: 'contents' }
})
export class ProjectLabelsComponent {
    /**
     * The labels.
     */
    readonly labels: InputSignal<ProjectLabelView[]> = input.required<ProjectLabelView[]>();
}