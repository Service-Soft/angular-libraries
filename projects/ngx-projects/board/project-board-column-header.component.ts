import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { faEllipsisVertical } from '@fortawesome/free-solid-svg-icons/faEllipsisVertical';
import { PROJECTS_CONFIG, ProjectBoardLabels, ProjectsCommonLabels, ProjectsConfig } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent } from '@service-soft/ui/icon';
import { MenuComponent, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';
import { ProjectColumnModel } from 'zibri-contract';

/**
 * The header of a column of the board, next to its name: whether its tasks are done, and for an editor the menu that
 * renames it, marks it as done or not, moves it back or forward and deletes it while it holds no task. Only used by
 * the board.
 */
@Component({
    selector: 'ngx-project-board-column-header',
    templateUrl: './project-board-column-header.component.html',
    imports: [BadgeComponent, ButtonComponent, IconComponent, MenuComponent, MenuItemComponent, MenuTriggerDirective],
    host: { class: 'contents' }
})
export class ProjectBoardColumnHeaderComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The column, or undefined while the board doesn't have it.
     */
    readonly column: InputSignal<ProjectColumnModel | undefined> = input.required<ProjectColumnModel | undefined>();

    /**
     * What the column is called on the board.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * The index of the column on the board.
     */
    readonly index: InputSignal<number> = input.required<number>();

    /**
     * How many columns the board has.
     */
    readonly count: InputSignal<number> = input.required<number>();

    /**
     * Whether the column holds no task.
     */
    readonly empty: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user changes the board.
     */
    readonly editable: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits the column the user wants to rename.
     */
    readonly rename: OutputEmitterRef<ProjectColumnModel> = output<ProjectColumnModel>();

    /**
     * Emits the column the user marks as done, or not done.
     */
    readonly toggleDone: OutputEmitterRef<ProjectColumnModel> = output<ProjectColumnModel>();

    /**
     * Emits -1 to move the column back, 1 to move it forward.
     */
    readonly move: OutputEmitterRef<-1 | 1> = output<-1 | 1>();

    /**
     * Emits the column the user deletes.
     */
    readonly remove: OutputEmitterRef<ProjectColumnModel> = output<ProjectColumnModel>();

    /**
     * The texts of the board.
     */
    protected readonly labels: ProjectBoardLabels = this.config.labels.board;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: ProjectsCommonLabels = this.config.labels.common;

    /**
     * The icon of the menu.
     */
    protected readonly menuIcon: typeof faEllipsisVertical = faEllipsisVertical;
}