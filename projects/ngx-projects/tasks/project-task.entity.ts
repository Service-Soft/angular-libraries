import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { PROJECTS_CONFIG, ProjectTasksLabels } from '@service-soft/ngx-projects/api';
import { ChangeSet, TaskModel } from 'zibri-contract';

/**
 * A task of a project, as the ProjectTaskService reads it for the list of the tasks across projects: its title, its
 * project, when it is due and whether it is done. It is changed on the board of its project, which its row links to.
 * Its texts are the ones of provideProjectsConfig.
 */
export class ProjectTask implements TaskModel {
    /**
     * The id of the task.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * Its title. The list filters by it and by the description at once.
     */
    @Property.string({ displayName: () => getLabels().title })
    title!: string;

    /**
     * The id of its project.
     */
    @Property.string({ displayName: () => getLabels().project, format: 'uuid' })
    projectId!: string;

    /**
     * The day it is due, like `2027-07-31T00:00:00.000Z`, or undefined or null for none.
     */
    @Property.string({ displayName: () => getLabels().due, required: false })
    dueOn?: string | null;

    /**
     * When it was done, undefined or null while it is open. The list filters by it with `done`.
     */
    @Property.string({ displayName: () => getLabels().status, required: false })
    doneAt?: string | null;

    // what the api answers beside.
    /**
     * The tenant of the project.
     */
    tenantId!: string;

    /**
     * The column of the board it is in.
     */
    columnId!: string;

    /**
     * What it is about.
     */
    description?: string | null;

    /**
     * Where it is in its column.
     */
    position!: number;

    /**
     * The ids of the users it is assigned to.
     */
    assigneeIds!: string[];

    /**
     * The ids of its labels.
     */
    labelIds!: string[];

    /**
     * The task it is a subtask of.
     */
    parentTaskId?: string | null;

    /**
     * The recurring task that created it.
     */
    recurringTaskId?: string | null;

    /**
     * Its history.
     */
    changeSets?: ChangeSet[];

    /**
     * The day it is due, like `2027-07-31`, or undefined for none. The ProjectTaskService resolves it.
     */
    dueDay?: string;

    /**
     * Whether it is due before today, the day of whoever looks at the list, and not done. The ProjectTaskService
     * resolves it once it loaded the task.
     */
    overdue?: boolean;

    /**
     * Whether it is done, which only the filter of the list sends: true for the done tasks, false for the open ones.
     */
    done?: boolean;

    /**
     * The user it is assigned to, which only the filter of the list sends.
     */
    assigneeId?: string;
}

/**
 * Gets the texts of the list of tasks of the app, as a text of the table runs in its injection context.
 * @returns The texts of the list.
 */
function getLabels(): ProjectTasksLabels {
    return inject(PROJECTS_CONFIG).labels.tasks;
}