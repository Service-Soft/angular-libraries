import { inject, Injectable } from '@angular/core';
import { EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { ProjectDayUtilities, ProjectsService } from '@service-soft/ngx-projects/api';
import { OrderConfig, PaginationResult, TaskModel } from 'zibri-contract';

import { ProjectTask } from './project-task.entity';

/**
 * What the tasks are filtered by: their title, which the api searches together with their description, whether they
 * are done, and the user they are assigned to.
 */
export type ProjectTaskFilter = {
    /**
     * The text the title or the description contains.
     */
    title: 'iLike',
    /**
     * Whether they are done.
     */
    done: 'equals',
    /**
     * The user they are assigned to.
     */
    assigneeId: 'equals'
};

const PROJECT_TASK_FILTER: ProjectTaskFilter = { title: 'iLike', done: 'equals', assigneeId: 'equals' };

/**
 * Reads the tasks of every project the user sees for ngx-entity, like for its table, through the ProjectsService: a
 * page of them, the soonest due first, filtered by title and description at once, by whether they are done and by
 * their assignee. A task is changed on the board of its project.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class ProjectTaskService extends EntityService<ProjectTask, ProjectTaskFilter> {
    private readonly projectsService: ProjectsService = inject(ProjectsService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof ProjectTask = ProjectTask;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.projectsService.resolveTasksUrl();

    override readonly filter: ProjectTaskFilter = PROJECT_TASK_FILTER;

    // the soonest due first, the only order of the api
    override readonly order: false = false;

    override async resolvePage(
        query: EntityPageQuery<ProjectTask, ProjectTaskFilter, OrderConfig<ProjectTask>>
    ): Promise<PaginationResult<ProjectTask>> {
        const page: PaginationResult<TaskModel> = await this.projectsService.resolveTasks({
            page: query.page,
            limit: query.limit,
            search: query.filter?.title?.trim(),
            assigneeId: query.filter?.assigneeId,
            done: query.filter?.done
        });
        // the day of whoever looks at the list: a task due yesterday is overdue wherever they are
        const today: string = ProjectDayUtilities.getToday();
        return { ...page, items: page.items.map(task => this.toEntity(task, today)) };
    }

    /**
     * Gets what a task is called: its title.
     * @param task - The task.
     * @returns The title, empty without one.
     */
    override getLabel(task: Partial<ProjectTask>): string {
        return task.title ?? '';
    }

    private toEntity(model: TaskModel, today: string): ProjectTask {
        const dueDay: string | undefined = model.dueOn == undefined ? undefined : ProjectDayUtilities.getDayOf(model.dueOn);
        return Object.assign(new ProjectTask(), model, {
            dueDay,
            overdue: model.doneAt == undefined && dueDay != undefined && dueDay < today
        });
    }
}