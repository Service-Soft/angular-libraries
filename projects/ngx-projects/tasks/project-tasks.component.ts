import { booleanAttribute, Component, computed, input, InputSignal, InputSignalWithTransform, linkedSignal, resource, ResourceRef, Signal, signal, TemplateRef, viewChild, WritableSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProjectDayUtilities, ProjectsAlertsComponent, ProjectsViewDirective, ProjectTasksLabels } from '@service-soft/ngx-projects/api';
import { ProjectTreeUtilities } from '@service-soft/ngx-projects/projects';
import { BadgeComponent } from '@service-soft/ui/badge';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent } from '@service-soft/ui/heading';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LinkComponent } from '@service-soft/ui/link';
import { TableCellContext, TableColumn, TableComponent } from '@service-soft/ui/table';
import { PaginationResult, ProjectModel, TaskModel, TaskQueryModel } from 'zibri-contract';

import { TaskRowView } from './task-row-view.model';

const EMPTY_PAGE: PaginationResult<TaskModel> = { items: [], totalAmount: 0 };

/**
 * What the tasks are loaded with: the query, and the revision of the projects, which loads them again on a change.
 */
type TasksParams = TaskQueryModel & {
    /**
     * The revision of the projects.
     */
    revision: number
};

/**
 * A template of a cell of the table.
 */
type TaskCell = TemplateRef<TableCellContext<TaskRowView>>;

/**
 * The tasks of every project the user sees, the soonest due first, a page at a time, like the ones assigned to them:
 * `<ngx-project-tasks [assigneeId]="userId" />`. Each links to its board, which opens it in a dialog, and shows its
 * project and when it is due. It lists the open tasks, searches them by title and description, and lists the done ones
 * on request. `compact` shows the first page alone, without heading, filters and pages, like on a dashboard.
 */
@Component({
    selector: 'ngx-project-tasks',
    templateUrl: './project-tasks.component.html',
    imports: [
        BadgeComponent,
        EmptyStateComponent,
        HeadingComponent,
        InputBooleanComponent,
        InputStringComponent,
        LinkComponent,
        ProjectsAlertsComponent,
        RouterLink,
        TableComponent
    ],
    host: { class: 'block' }
})
export class ProjectTasksComponent extends ProjectsViewDirective {
    /**
     * The id of the user whose tasks show, undefined for every task.
     */
    readonly assigneeId: InputSignal<string | undefined> = input<string>();

    /**
     * Whether only the first page shows, without heading, filters and pages, like on a dashboard.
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

    private readonly titleCell: Signal<TaskCell> = viewChild.required<TaskCell>('titleCell');

    private readonly dueCell: Signal<TaskCell> = viewChild.required<TaskCell>('dueCell');

    /**
     * The heading of the list.
     */
    protected readonly shownLabel: Signal<string> = computed(() => this.label() ?? this.labels.tasks);

    /**
     * How many tasks a page of the table has.
     */
    protected readonly shownPageSize: WritableSignal<number> = linkedSignal(() => this.pageSize());

    /**
     * What the tasks are searched for.
     */
    protected readonly search: WritableSignal<string> = signal('');

    /**
     * Whether the tasks that are done show as well.
     */
    protected readonly showDone: WritableSignal<boolean> = signal(false);

    /**
     * The page of the table. It starts over when a filter changes.
     */
    protected readonly page: WritableSignal<number> = linkedSignal({
        source: () => [this.assigneeId(), this.search(), this.showDone(), this.shownPageSize()],
        computation: () => 1
    });

    private readonly tasks: ResourceRef<PaginationResult<TaskModel>> = resource({
        params: (): TasksParams => ({
            page: this.page(),
            limit: this.shownPageSize(),
            assigneeId: this.assigneeId(),
            search: this.search().trim(),
            done: this.showDone() ? undefined : false,
            revision: this.projectsService.revision()
        }),
        loader: async ({ params }) => await this.projectsService.resolveTasks(params),
        defaultValue: EMPTY_PAGE
    });

    // the names of the projects of the tasks
    private readonly projects: ResourceRef<ProjectModel[]> = resource({
        params: () => this.projectsService.revision(),
        loader: async () => await this.projectsService.resolveAllProjects(false),
        defaultValue: []
    });

    // reading the value of a resource that failed throws.
    private readonly result: Signal<PaginationResult<TaskModel>> = computed(() => this.tasks.hasValue() ? this.tasks.value() : EMPTY_PAGE);

    /**
     * Whether the tasks are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.tasks.isLoading());

    /**
     * Whether the tasks couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.tasks.error() != undefined);

    /**
     * How many tasks match the filters on all pages together, or 0 in compact, which shows no pages.
     */
    protected readonly totalAmount: Signal<number> = computed(() => this.compact() ? 0 : this.result().totalAmount);

    /**
     * What the list says without tasks.
     */
    protected readonly emptyTitle: Signal<string> = computed(() => {
        if (this.search().trim() !== '') {
            return this.labels.noMatches;
        }
        return this.showDone() ? this.labels.noTasks : this.labels.noOpenTasks;
    });

    /**
     * The tasks of the page.
     */
    protected readonly rows: Signal<TaskRowView[]> = computed(() => {
        const projects: ProjectModel[] = this.projects.hasValue() ? this.projects.value() : [];
        // the day of whoever looks at the list: a task due yesterday is overdue wherever they are
        const today: string = ProjectDayUtilities.getToday();
        return this.result().items.map(task => this.toRow(task, projects, today));
    });

    /**
     * The columns of the table, whose title, a link to the task, and due date, with whether it is overdue or done, show
     * by templates of the view.
     */
    protected readonly columns: Signal<TableColumn<TaskRowView>[]> = computed(() => [
        { key: 'title', label: this.labels.title, value: row => row.title, cell: this.titleCell() },
        { key: 'project', label: this.labels.project, value: row => row.project },
        { key: 'due', label: this.labels.due, value: row => row.due, cell: this.dueCell() }
    ]);

    /**
     * Gets the key of a row of the table.
     * @param row - The row.
     * @returns The id of its task.
     */
    protected readonly getRowKey: (row: TaskRowView) => string = row => row.id;

    private toRow(task: TaskModel, projects: ProjectModel[], today: string): TaskRowView {
        const project: ProjectModel | undefined = projects.find(candidate => candidate.id === task.projectId);
        const dueOn: string | undefined = task.dueOn == undefined ? undefined : ProjectDayUtilities.getDayOf(task.dueOn);
        const done: boolean = task.doneAt != undefined;
        return {
            id: task.id,
            title: task.title,
            link: this.getTaskLink(task),
            project: project == undefined ? '' : ProjectTreeUtilities.getPath(project, projects),
            dueOn,
            due: dueOn == undefined ? '' : this.formatDay(dueOn),
            overdue: !done && dueOn != undefined && dueOn < today,
            done
        };
    }
}