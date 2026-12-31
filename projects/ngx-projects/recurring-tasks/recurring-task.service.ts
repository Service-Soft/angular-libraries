import { inject, Injectable } from '@angular/core';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { EntityListUtilities, EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { AssigneeCalendarsUtilities, ProjectsService } from '@service-soft/ngx-projects/api';
import { FilterConfig, NewRecurringTaskModel, OrderConfig, PaginationResult, RecurringTaskChangeModel, RecurringTaskModel } from 'zibri-contract';

import { RecurringTaskScope } from './recurring-task-scope.model';
import { RecurringTask } from './recurring-task.entity';
import { RecurringTaskUtilities } from './recurring-task.utilities';

/**
 * Reads and writes the recurring tasks of a project for ngx-entity, through the ProjectsService: all of them at once,
 * by title, which the table pages in the browser. They are listed and created below their project, the scope of the
 * table, `<ngx-entity-table [service]="recurringTaskService" [scope]="{ projectId }">`, and changed, paused, resumed
 * and deleted by their id.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class RecurringTaskService
    extends EntityService<RecurringTask, FilterConfig<RecurringTask>, OrderConfig<RecurringTask>, RecurringTaskScope> {
    private readonly projectsService: ProjectsService = inject(ProjectsService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof RecurringTask = RecurringTask;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.projectsService.resolveRecurringTasksUrl();

    // all of them at once
    override readonly paged: boolean = false;

    // by title, the order of the api
    override readonly order: false = false;

    override async resolvePage(
        query: EntityPageQuery<RecurringTask, FilterConfig<RecurringTask>, OrderConfig<RecurringTask>>,
        scope?: RecurringTaskScope
    ): Promise<PaginationResult<RecurringTask>> {
        const models: RecurringTaskModel[] = await this.projectsService.resolveRecurringTasks(this.validateScope(scope).projectId);
        return EntityListUtilities.resolvePage(models.map(model => RecurringTaskUtilities.resolveRecurringTask(model)), query, undefined);
    }

    override async create(values: Partial<RecurringTask>, scope?: RecurringTaskScope): Promise<RecurringTask> {
        const model: NewRecurringTaskModel = RecurringTaskUtilities.resolveModel(values);
        const created: RecurringTaskModel = await this.projectsService.createRecurringTask(this.validateScope(scope).projectId, model);
        return RecurringTaskUtilities.resolveRecurringTask(created);
    }

    /**
     * Changes a recurring task, sending only what changed: its recurrence as a whole, as changing it creates no
     * occurrence due before the day it is changed on.
     * @param original - The recurring task as it was loaded.
     * @param current - The recurring task with the user's changes.
     * @returns The recurring task as the api saved it.
     */
    override async update(original: RecurringTask, current: Partial<RecurringTask>): Promise<RecurringTask> {
        const changes: Partial<RecurringTask> = EntityUtilities.resolveChanges(this.entity, original, current);
        const model: NewRecurringTaskModel = RecurringTaskUtilities.resolveModel({ ...original, ...current });
        const change: RecurringTaskChangeModel = {};
        for (const key of Object.keys(changes)) {
            Reflect.set(change, key, Reflect.get(model, key));
        }
        // left out of the model while nothing is chosen, which takes it from above again
        if ('assigneeCalendars' in changes) {
            change.assigneeCalendars = AssigneeCalendarsUtilities.getValue(changes.assigneeCalendars);
        }
        return RecurringTaskUtilities.resolveRecurringTask(await this.projectsService.updateRecurringTask(original.id, change));
    }

    override async delete(recurringTask: RecurringTask): Promise<void> {
        await this.projectsService.deleteRecurringTask(recurringTask.id);
    }

    /**
     * Pauses a recurring task, so it creates no occurrence, or resumes it, which creates no occurrence due while it was
     * paused.
     * @param recurringTask - The recurring task.
     * @param paused - True to pause it, false to resume it.
     * @returns The recurring task as the api saved it.
     */
    async updatePaused(recurringTask: RecurringTask, paused: boolean): Promise<RecurringTask> {
        return RecurringTaskUtilities.resolveRecurringTask(await this.projectsService.updateRecurringTask(recurringTask.id, { paused }));
    }

    /**
     * Gets what a recurring task is called: its title.
     * @param recurringTask - The recurring task.
     * @returns The title, empty without one.
     */
    override getLabel(recurringTask: Partial<RecurringTask>): string {
        return recurringTask.title ?? '';
    }

    // the recurring tasks are always listed and created below a project.
    private validateScope(scope: RecurringTaskScope | undefined): RecurringTaskScope {
        if (scope == undefined) {
            throw new TypeError('The recurring tasks are listed and created below a project: give the table the scope { projectId }.');
        }
        return scope;
    }
}