import { Component, computed, inject, input, InputSignal, output, OutputEmitterRef, Signal } from '@angular/core';
import { faEllipsisVertical } from '@fortawesome/free-solid-svg-icons/faEllipsisVertical';
import { PROJECTS_CONFIG, ProjectsCommonLabels, ProjectsConfig, ProjectsTreeLabels } from '@service-soft/ngx-projects/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent } from '@service-soft/ui/icon';
import { MenuComponent, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';
import { ProjectModel } from 'zibri-contract';

import { ProjectNode } from './project-node.model';

/**
 * The menu of a project of the tree: with `canWrite` it adds a project below one that isn't archived, and with
 * `canManage` it archives the project or brings it back. Shows only with one of them. Only used by the tree.
 */
@Component({
    selector: 'ngx-project-menu',
    templateUrl: './project-menu.component.html',
    imports: [ButtonComponent, IconComponent, MenuComponent, MenuItemComponent, MenuTriggerDirective],
    host: { class: 'contents' }
})
export class ProjectMenuComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The project of the tree.
     */
    readonly node: InputSignal<ProjectNode> = input.required<ProjectNode>();

    /**
     * Whether the user creates projects.
     */
    readonly canWrite: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user archives projects and brings them back.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits the project to add a project below.
     */
    readonly addBelow: OutputEmitterRef<ProjectModel> = output<ProjectModel>();

    /**
     * Emits the project to archive.
     */
    readonly archive: OutputEmitterRef<ProjectModel> = output<ProjectModel>();

    /**
     * Emits the archived project to bring back.
     */
    readonly unarchive: OutputEmitterRef<ProjectModel> = output<ProjectModel>();

    /**
     * The texts of the tree.
     */
    protected readonly labels: ProjectsTreeLabels = this.config.labels.projects;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: ProjectsCommonLabels = this.config.labels.common;

    /**
     * The icon of the menu.
     */
    protected readonly menuIcon: typeof faEllipsisVertical = faEllipsisVertical;

    /**
     * Whether the user adds a project below the project: one that isn't archived.
     */
    protected readonly canAddBelow: Signal<boolean> = computed(() => this.canWrite() && !this.node().archived);

    /**
     * Whether the menu has anything to do.
     */
    protected readonly shown: Signal<boolean> = computed(() => this.canAddBelow() || this.canManage());
}