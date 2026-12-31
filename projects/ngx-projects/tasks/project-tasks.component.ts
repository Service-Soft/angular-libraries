import { booleanAttribute, Component, computed, effect, inject, input, InputSignal, InputSignalWithTransform, linkedSignal, resource, ResourceRef, Signal, TemplateRef, untracked, viewChild, WritableSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { ProjectsViewDirective, ProjectTasksLabels } from '@service-soft/ngx-projects/api';
import { ProjectTreeUtilities } from '@service-soft/ngx-projects/projects';
import { BadgeComponent } from '@service-soft/ui/badge';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { TableCellContext, TableFilters } from '@service-soft/ui/table';
import { FilterValue, ProjectModel } from 'zibri-contract';

import { ProjectTask } from './project-task.entity';
import { ProjectTaskFilter, ProjectTaskService } from './project-task.service';

/**
 * A template of a cell of the table.
 */
type TaskCell = TemplateRef<TableCellContext<ProjectTask>>;

/**
 * The tasks of every project the user sees, the soonest due first, a page at a time, like the ones assigned to them:
 * `<ngx-project-tasks [assigneeId]="userId" />`. A click on a task opens it on its board, in a dialog, and each shows its
 * project, when it is due and whether it is done. It is an ngx-entity-table of the ProjectTaskService, which lists the
 * open tasks first: the filter of the status lists the done ones as well, and the filter of the title searches the
 * titles and descriptions. `compact` shows the first page of the open tasks alone, without heading, filters and pages,
 * like on a dashboard. A failure to load them goes to the ErrorHandler of the app.
 */
@Component({
    selector: 'ngx-project-tasks',
    templateUrl: './project-tasks.component.html',
    imports: [BadgeComponent, EmptyStateComponent, EntityTableComponent, RouterLink],
    // the services of the entities here rather than in the root, so they read with the ProjectsService of where it is used.
    providers: [ProjectTaskService],
    host: { class: 'block' }
})
export class ProjectTasksComponent extends ProjectsViewDirective {
    /**
     * The id of the user whose tasks show, undefined for every task.
     */
    readonly assigneeId: InputSignal<string | undefined> = input<string>();

    /**
     * Whether only the first page of the open tasks shows, without heading, filters and pages, like on a dashboard.
     */
    readonly compact: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * How many tasks a page has. The default, also for undefined, comes from `tasksPageSize` of provideProjectsConfig.
     */
    readonly pageSize: InputSignalWithTransform<number, number | undefined> = input(this.config.tasksPageSize, {
        // a router binding its data to the inputs sets undefined
        transform: (value: number | undefined) => value ?? this.config.tasksPageSize
    });

    /**
     * The heading of the list, and what screen readers call its table, like 'My tasks'. The default comes from the
     * labels of provideProjectsConfig.
     */
    readonly label: InputSignal<string | undefined> = input<string>();

    /**
     * The texts of the list.
     */
    protected readonly labels: ProjectTasksLabels = this.config.labels.tasks;

    /**
     * The tasks, for the table.
     */
    protected readonly service: ProjectTaskService = inject(ProjectTaskService);

    private readonly router: Router = inject(Router);

    private readonly table: Signal<EntityTableComponent<ProjectTask, ProjectTaskFilter>>
        = viewChild.required<EntityTableComponent<ProjectTask, ProjectTaskFilter>>('table');

    private readonly titleCell: Signal<TaskCell> = viewChild.required<TaskCell>('titleCell');

    private readonly dueCell: Signal<TaskCell> = viewChild.required<TaskCell>('dueCell');

    private readonly statusCell: Signal<TaskCell> = viewChild.required<TaskCell>('statusCell');

    /**
     * The heading of the list.
     */
    protected readonly shownLabel: Signal<string> = computed(() => this.label() ?? this.labels.tasks);

    /**
     * How many tasks a page of the table has.
     */
    protected readonly shownPageSize: WritableSignal<number> = linkedSignal(() => this.pageSize());

    /**
     * The filters of the columns, the open tasks at first. Compact has none, the fixed filter lists the open tasks.
     */
    protected readonly filters: WritableSignal<TableFilters> = linkedSignal<TableFilters>(() => this.compact() ? {} : { doneAt: false });

    /**
     * What the table always filters by: the assignee, and in compact only the open tasks.
     */
    protected readonly fixedFilter: Signal<FilterValue<ProjectTask, ProjectTaskFilter>> = computed(() => ({
        assigneeId: this.assigneeId(),
        ...this.compact() ? { done: false } : {}
    }));

    // the names of the projects of the tasks
    private readonly projects: ResourceRef<ProjectModel[]> = resource({
        params: () => this.projectsService.revision(),
        loader: async () => await this.projectsService.resolveAllProjects(false),
        defaultValue: []
    });

    /**
     * Whether the title is filtered by, so the list says that no task matches.
     */
    protected readonly isSearching: Signal<boolean> = computed(() => {
        const title: unknown = this.filters()['title'];
        return typeof title === 'string' && title.trim() !== '';
    });

    /**
     * What the list says without tasks.
     */
    protected readonly emptyTitle: Signal<string> = computed(() => {
        if (this.isSearching()) {
            return this.labels.noMatches;
        }
        return this.compact() || this.filters()['doneAt'] === false ? this.labels.noOpenTasks : this.labels.noTasks;
    });

    /**
     * The columns of the table: the title, a link to the task, the path of its project, its due day, with whether it is
     * overdue, and whether it is done, which filters by `done`.
     */
    protected readonly columns: Signal<EntityTableColumnInput<ProjectTask>[]> = computed(() => {
        const projects: ProjectModel[] = this.projects.hasValue() ? this.projects.value() : [];
        return [
            { key: 'title', cell: this.titleCell() },
            { key: 'projectId', value: task => this.resolveProjectPath(task, projects) },
            { key: 'dueOn', value: task => task.dueDay == undefined ? '' : this.formatDay(task.dueDay), cell: this.dueCell() },
            {
                key: 'doneAt',
                value: task => task.doneAt == undefined ? this.labels.open : this.labels.done,
                cell: this.statusCell(),
                filter: {
                    key: 'done',
                    options: () => Promise.resolve([{ label: this.labels.open, value: false }, { label: this.labels.done, value: true }])
                }
            }
        ];
    });

    constructor() {
        super();
        // a change of the projects, like a task moved on a board, loads the page again
        const revision: number = this.projectsService.revision();
        effect(() => {
            if (this.projectsService.revision() !== revision) {
                untracked(() => this.table().reload());
            }
        });
    }

    /**
     * Opens a task on its board, in a dialog.
     * @param task - The task the user clicked.
     */
    protected open(task: ProjectTask): void {
        void this.router.navigate(this.getTaskLink(task));
    }

    private resolveProjectPath(task: ProjectTask, projects: ProjectModel[]): string {
        const project: ProjectModel | undefined = projects.find(candidate => candidate.id === task.projectId);
        return project == undefined ? '' : ProjectTreeUtilities.getPath(project, projects);
    }
}