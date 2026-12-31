import { Component, computed, inject, input, InputSignal, resource, ResourceRef, Signal, TemplateRef, viewChild, WritableSignal, signal } from '@angular/core';
import { faPause } from '@fortawesome/free-solid-svg-icons/faPause';
import { faPlay } from '@fortawesome/free-solid-svg-icons/faPlay';
import { EntityAction } from '@service-soft/ngx-entity/entity';
import { EntityBulkAction, EntityRowActionsComponent, EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { ProjectDayUtilities, ProjectRoleUtilities, ProjectsViewDirective, RecurringTasksLabels } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { TableCellContext } from '@service-soft/ui/table';
import { ProjectWithAccessModel, TaskRecurrenceModel } from 'zibri-contract';

import { RecurringTaskScope } from './recurring-task-scope.model';
import { RecurringTask } from './recurring-task.entity';
import { RecurringTaskService } from './recurring-task.service';
import { RecurringTaskUtilities } from './recurring-task.utilities';

/**
 * The recurring tasks of a project of the api of provideProjectsConfig, in a table:
 * `<ngx-project-recurring-tasks [projectId]="id" />`. Each shows when it is due in words, like 'Every year, in July, on
 * day 31', from and until when, and whether it is paused, and opens in a dialog with all it holds. An editor of a
 * project that isn't archived, by the role the api answers with the project, adds them, changes them in the dialog,
 * pauses, resumes and deletes them, one at a time or the selected ones at once. The form holds the recurrence of the
 * api, every so many days, weeks, months or years on the weekdays or the day of the month they take, the first and
 * last day and the most occurrences, the time zone whose days count, the lead time, and what happens to a due date on
 * a day off. Each occurrence is due on a day.
 */
@Component({
    selector: 'ngx-project-recurring-tasks',
    templateUrl: './recurring-tasks.component.html',
    imports: [BadgeComponent, EmptyStateComponent, EntityRowActionsComponent, EntityTableComponent],
    // the services of the entities here rather than in the root, so they read with the ProjectsService of where it is used.
    providers: [RecurringTaskService],
    host: { class: 'block' }
})
export class RecurringTasksComponent extends ProjectsViewDirective {
    /**
     * The id of the project, like from the route with withComponentInputBinding.
     */
    readonly projectId: InputSignal<string> = input.required<string>();

    /**
     * The texts of the recurring tasks.
     */
    protected readonly labels: RecurringTasksLabels = this.config.labels.recurringTasks;

    /**
     * The service of the recurring tasks.
     */
    protected readonly service: RecurringTaskService = inject(RecurringTaskService);

    /**
     * What the recurring tasks are listed and created below: the project.
     */
    protected readonly scope: Signal<RecurringTaskScope> = computed(() => ({ projectId: this.projectId() }));

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * The cell of whether a recurring task is paused.
     */
    private readonly pausedCell: Signal<TemplateRef<TableCellContext<RecurringTask>>> = viewChild.required('pausedCell');

    /**
     * The columns of the table: the title, when it is due in words, from and until when, and whether it is paused.
     */
    protected readonly columns: Signal<EntityTableColumnInput<RecurringTask>[]> = computed(() => [
        'title',
        { key: 'recurrence', value: task => this.resolveSummary(task) },
        { key: 'startsOn', label: this.labels.activePeriod, value: task => this.resolvePeriod(task) },
        { key: 'paused', label: this.labels.status, value: task => task.paused ? this.labels.paused : '', cell: this.pausedCell() }
    ]);

    /**
     * What an editor does with a recurring task besides changing and deleting it: pause it, or resume a paused one.
     */
    protected readonly rowActions: EntityAction<RecurringTask>[] = [
        {
            label: this.labels.pause,
            name: task => `${this.labels.pause} ${task.title}`,
            icon: faPause,
            shown: task => task.paused !== true,
            run: async task => await this.updatePaused([task], true),
            after: 'reload'
        },
        {
            label: this.labels.resume,
            name: task => `${this.labels.resume} ${task.title}`,
            icon: faPlay,
            shown: task => task.paused === true,
            run: async task => await this.updatePaused([task], false),
            after: 'reload'
        }
    ];

    /**
     * What an editor does with the selected recurring tasks besides deleting them: pause the running ones, or resume the
     * paused ones.
     */
    protected readonly bulkActions: EntityBulkAction<RecurringTask>[] = [
        {
            label: this.labels.pause,
            icon: faPause,
            appliesTo: task => task.paused !== true,
            run: async tasks => await this.updatePaused(tasks, true)
        },
        {
            label: this.labels.resume,
            icon: faPlay,
            appliesTo: task => task.paused === true,
            run: async tasks => await this.updatePaused(tasks, false)
        }
    ];

    private readonly project: ResourceRef<ProjectWithAccessModel | undefined> = resource({
        params: () => this.projectId(),
        loader: async ({ params }) => await this.projectsService.resolveProject(params)
    });

    /**
     * Whether the user writes recurring tasks: an editor of a project that isn't archived, by the role the api answers
     * with the project.
     */
    protected readonly editable: Signal<boolean> = computed(() => {
        const project: ProjectWithAccessModel | undefined = this.project.hasValue() ? this.project.value() : undefined;
        return ProjectRoleUtilities.mayEdit(project?.access.role, project);
    });

    /**
     * The heading of the dialog of a recurring task: changing it for an editor.
     */
    protected readonly editTitle: Signal<string | undefined> = computed(() => this.editable() ? this.labels.change : undefined);

    /**
     * The paragraphs of the question before a recurring task is deleted.
     */
    protected readonly deleteParagraphs: string[] = [this.labels.deleteWarning];

    // pauses or resumes recurring tasks, and says so.
    private async updatePaused(tasks: RecurringTask[], paused: boolean): Promise<void> {
        this.announcement.set('');
        const saved: RecurringTask[] = await Promise.all(tasks.map(async task => await this.service.updatePaused(task, paused)));
        this.announcement.set(saved.map(task => this.labels.saved(task.title)).join(' '));
    }

    private resolveSummary(task: RecurringTask): string {
        const recurrence: TaskRecurrenceModel = RecurringTaskUtilities.resolveRecurrenceModel(task.recurrence);
        return RecurringTaskUtilities.resolveSummary(recurrence, this.labels, this.locale);
    }

    private resolvePeriod(task: RecurringTask): string {
        const until: Date | undefined = task.recurrence.until;
        return this.labels.period(this.formatDayOf(task.startsOn), until == undefined ? undefined : this.formatDayOf(until));
    }

    // a day of the form, which is the day of the api wherever the browser is.
    private formatDayOf(date: Date): string {
        return this.formatDay(ProjectDayUtilities.getDay(date));
    }
}