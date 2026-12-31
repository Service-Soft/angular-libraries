import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { AssigneeCalendarsChoice, AssigneeCalendarsUtilities, PROJECTS_CONFIG, ProjectBoardService, ProjectsCommonLabels, ProjectsService, ProjectTaskLabels } from '@service-soft/ngx-projects/api';
import { InputOption } from '@service-soft/ui/input';
import { ProjectUserModel, TaskModel, ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

/**
 * The fields of a task an editor changes in its details, as the ProjectTaskDetailsService saves them: its title, its
 * description as markdown, the day it is due, the task it is a part of, whom it is assigned to and its labels. The
 * options come from the board of its project, which the ProjectBoardService of the view holds, and follow its changes.
 * Its texts are the ones of provideProjectsConfig.
 */
export class ProjectTaskDetails {
    /**
     * The id of the task.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * The id of its project, whose users it is assigned to.
     */
    @Property.string({ displayName: 'Project', format: 'uuid', readonly: true, display: false })
    projectId!: string;

    /**
     * Its title.
     */
    @Property.string({
        displayName: () => getLabels().title,
        maxLength: ZIBRI_PROJECTS_LIMITS.TITLE_MAX_LENGTH,
        defaultWidths: [12, 12, 12]
    })
    title!: string;

    /**
     * What is to be done, as markdown.
     */
    @Property.string({
        displayName: () => getLabels().description,
        description: () => getLabels().markdownHint,
        displayStyle: 'textarea',
        rows: 6,
        required: false,
        maxLength: ZIBRI_PROJECTS_LIMITS.DESCRIPTION_MAX_LENGTH,
        defaultWidths: [12, 12, 12]
    })
    description?: string;

    /**
     * The day it is due, at its midnight in the time zone of the browser.
     */
    @Property.date({ displayName: () => getLabels().dueOn, required: false })
    dueOn?: Date;

    /**
     * The task it is a part of: any other task of the board that is no part of it.
     */
    @Property.string({
        displayName: () => getLabels().parent,
        required: false,
        displayStyle: 'dropdown',
        placeholder: () => getLabels().noParent,
        // read before anything is awaited, so the options follow the board
        loadOptions: async task => await Promise.resolve(resolveParentOptions(inject(ProjectBoardService).board()?.tasks ?? [], task.id))
    })
    parentTaskId?: string;

    /**
     * The users it is assigned to, of those who see the project.
     */
    @Property.array({
        displayName: () => getLabels().assignees,
        required: false,
        items: {
            type: 'string',
            restrictToOptions: true,
            searchable: true,
            loadOptions: async task => await resolveAssigneeOptions(inject(ProjectsService), task.projectId)
        }
    })
    assigneeIds!: string[];

    /**
     * Its labels, of those of the board.
     */
    @Property.array({
        displayName: () => getLabels().labels,
        required: false,
        items: {
            type: 'string',
            restrictToOptions: true,
            searchable: true,
            // read before anything is awaited, so the options follow the board
            loadOptions: async () => await Promise.resolve((inject(ProjectBoardService).board()?.labels ?? [])
                .map(label => ({ label: label.name, value: label.id })))
        }
    })
    labelIds!: string[];

    /**
     * Whether its due date is written into the calendars of its assignees, or undefined for what the calendar of its
     * project says. Only shows where the api writes into them, see `assigneeCalendars` of provideProjectsConfig.
     */
    @Property.string({
        displayName: () => getCommonLabels().assigneeCalendars,
        description: () => getCommonLabels().assigneeCalendarsHint,
        placeholder: () => getCommonLabels().projectAssigneeCalendars,
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve(AssigneeCalendarsUtilities.getOptions(getCommonLabels())),
        restrictToOptions: true,
        required: false,
        display: () => inject(PROJECTS_CONFIG).assigneeCalendars
    })
    assigneeCalendars?: AssigneeCalendarsChoice;
}

/**
 * Gets the texts of a task, as a text of the form runs in its injection context.
 * @returns The texts of a task.
 */
function getLabels(): ProjectTaskLabels {
    return inject(PROJECTS_CONFIG).labels.task;
}

/**
 * Gets the texts several views share, as a text of the form runs in its injection context.
 * @returns The common texts.
 */
function getCommonLabels(): ProjectsCommonLabels {
    return inject(PROJECTS_CONFIG).labels.common;
}

/**
 * Resolves the tasks a task can be a part of: every other task of the board that is no part of it.
 * @param tasks - The tasks of the board.
 * @param taskId - The id of the task, undefined for a new one.
 * @returns The options of the parent.
 */
function resolveParentOptions(tasks: TaskModel[], taskId: string | undefined): InputOption<string>[] {
    const parts: Set<string | undefined> = new Set([taskId]);
    // a part of a part is a part as well, so the set grows until no task is added
    for (let size: number = 0; size !== parts.size;) {
        size = parts.size;
        for (const task of tasks) {
            if (parts.has(task.parentTaskId ?? undefined)) {
                parts.add(task.id);
            }
        }
    }
    return tasks.filter(task => !parts.has(task.id)).map(task => ({ label: task.title, value: task.id }));
}

/**
 * Resolves the users a task can be assigned to: those who see its project.
 * @param projectsService - The service that loads them.
 * @param projectId - The id of the project, undefined for none.
 * @returns The options of the assignees.
 */
async function resolveAssigneeOptions(projectsService: ProjectsService, projectId: string | undefined): Promise<InputOption<string>[]> {
    const users: ProjectUserModel[] = projectId == undefined ? [] : await projectsService.resolveProjectUsers(projectId);
    return users.map(user => ({ label: user.name, value: user.id }));
}