import { inject, Injectable } from '@angular/core';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { AssigneeCalendarsUtilities, ProjectDayUtilities, ProjectsService } from '@service-soft/ngx-projects/api';
import { TaskChangeModel, TaskModel } from 'zibri-contract';

import { ProjectTaskDetails } from './project-task-details.entity';

/**
 * Saves the details of the tasks of the api of provideProjectsConfig for ngx-entity, like the editor of a task does,
 * through the ProjectsService: only what the user changed, so what somebody else changed meanwhile stays.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class ProjectTaskDetailsService extends EntityService<ProjectTaskDetails> {
    private readonly projectsService: ProjectsService = inject(ProjectsService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof ProjectTaskDetails = ProjectTaskDetails;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.projectsService.resolveTasksUrl();

    // the api takes days without a time, and clears what is null.
    override async update(original: ProjectTaskDetails, current: Partial<ProjectTaskDetails>): Promise<ProjectTaskDetails> {
        const changes: Partial<ProjectTaskDetails> = EntityUtilities.resolveChanges(this.entity, original, current);
        return this.toDetails(await this.projectsService.updateTask(this.getId(original), this.toChange(changes)));
    }

    /**
     * Gets the details of a task as the api answers it.
     * @param task - The task.
     * @returns Its details.
     */
    toDetails(task: TaskModel): ProjectTaskDetails {
        return {
            id: task.id,
            projectId: task.projectId,
            title: task.title,
            description: task.description ?? undefined,
            dueOn: task.dueOn == undefined ? undefined : ProjectDayUtilities.getDate(task.dueOn),
            parentTaskId: task.parentTaskId ?? undefined,
            assigneeIds: task.assigneeIds,
            labelIds: task.labelIds,
            assigneeCalendars: AssigneeCalendarsUtilities.getChoice(task.assigneeCalendars)
        };
    }

    /* eslint-disable unicorn/no-null -- the api clears what is null and keeps what is absent */
    private toChange(changes: Partial<ProjectTaskDetails>): TaskChangeModel {
        const change: TaskChangeModel = {};
        if ('title' in changes) {
            change.title = (changes.title ?? '').trim();
        }
        if ('description' in changes) {
            const description: string = changes.description?.trim() ?? '';
            change.description = description === '' ? null : description;
        }
        if ('dueOn' in changes) {
            // the day the input shows, wherever the browser is
            change.dueOn = changes.dueOn == undefined ? null : ProjectDayUtilities.getDay(changes.dueOn);
        }
        if ('parentTaskId' in changes) {
            change.parentTaskId = changes.parentTaskId ?? null;
        }
        if ('assigneeIds' in changes) {
            change.assigneeIds = changes.assigneeIds ?? [];
        }
        if ('assigneeCalendars' in changes) {
            change.assigneeCalendars = AssigneeCalendarsUtilities.getValue(changes.assigneeCalendars);
        }
        if ('labelIds' in changes) {
            change.labelIds = changes.labelIds ?? [];
        }
        return change;
    }
    /* eslint-enable unicorn/no-null */
}