import { HttpErrorResponse } from '@angular/common/http';
import { Directive, inject, LOCALE_ID } from '@angular/core';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { HeadingLevel } from '@service-soft/ui/heading';
import { ProjectUserModel, SharedUserModel, TaskModel } from 'zibri-contract';

import { ProjectDayUtilities } from './project-day.utilities';
import { ProjectsCommonLabels } from './projects-common-labels.model';
import { ProjectsConfig } from './projects-config.model';
import { PROJECTS_CONFIG } from './projects-config.provider';
import { ProjectsService } from './projects.service';

// the sections of a view are headed one level below it, and a heading of level 6 has no level below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

/**
 * What the views of the projects share: the config, the service, writing days and moments in the language of the app,
 * the names of users, the links to projects and tasks, and the questions before deleting. The tree, the board, the
 * task, the sharing, the recurring tasks and the calendar extend it.
 */
@Directive()
export abstract class ProjectsViewDirective {
    /**
     * The config of the projects.
     */
    protected readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * Sends the requests of the projects.
     */
    protected readonly projectsService: ProjectsService = inject(ProjectsService);

    /**
     * The language of the app, which days and moments are written in.
     */
    protected readonly locale: string = inject(LOCALE_ID);

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: ProjectsCommonLabels = this.config.labels.common;

    /**
     * The level of the heading of the view.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of the sections of the view.
     */
    protected readonly sectionLevel: HeadingLevel = SECTION_LEVELS[this.config.headingLevel];

    private readonly dialogService: DialogService = inject(DialogService);

    /**
     * Formats the day of a moment, like a due date, in the time zone of the browser.
     * @param date - The moment, as the api writes it.
     * @returns The day as it shows.
     */
    protected formatDate(date: string): string {
        return new Intl.DateTimeFormat(this.locale, this.config.dateFormat).format(new Date(date));
    }

    /**
     * Formats a moment, like when a comment was written, in the time zone of the browser.
     * @param date - The moment, as the api writes it.
     * @returns The day and the time as they show.
     */
    protected formatDateTime(date: string): string {
        return new Intl.DateTimeFormat(this.locale, this.config.dateTimeFormat).format(new Date(date));
    }

    /**
     * Formats a day the api names as text, like the first day of a recurring task.
     * @param day - The day, like `2027-07-31`.
     * @returns The day as it shows.
     */
    protected formatDay(day: string): string {
        return ProjectDayUtilities.formatDay(day, this.config.dateFormat, this.locale);
    }

    /**
     * Finds the name of a user.
     * @param users - The users the api answered, like the assignees of a board.
     * @param userId - The id of the user.
     * @returns The name, or that the user is unknown.
     */
    protected findUserName(users: (ProjectUserModel | SharedUserModel)[], userId: string): string {
        return users.find(user => user.id === userId)?.name ?? this.commonLabels.unknownUser;
    }

    /**
     * Gets the link to the board of a project.
     * @param projectId - The id of the project.
     * @returns The commands of the router link.
     */
    protected getProjectLink(projectId: string): string[] {
        return [this.config.projectPath, projectId];
    }

    /**
     * Gets the link to a task, which opens it in a dialog over the board of its project.
     * @param task - The task.
     * @returns The commands of the router link.
     */
    protected getTaskLink(task: Pick<TaskModel, 'id' | 'projectId'>): string[] {
        return [this.config.projectPath, task.projectId, this.config.taskPath, task.id];
    }

    /**
     * Asks before something is deleted or ended, with the cancel button first.
     * @param title - The question.
     * @param paragraph - What it does.
     * @param confirmButtonLabel - The button that does it.
     * @returns Whether the user confirmed it.
     */
    protected async confirm(title: string, paragraph: string, confirmButtonLabel: string): Promise<boolean> {
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, {
            title,
            paragraphs: [paragraph],
            confirmButtonLabel,
            cancelButtonLabel: this.commonLabels.cancel,
            confirmButtonColor: 'error'
        }).closed;
        return confirmed === true;
    }

    /**
     * Resolves what the view says about a request the api refused: its message, or that it couldn't be sent.
     * @param error - What the request rejected with.
     * @returns The message, its paragraphs one per line.
     * @throws The error, when it is no answer of the api but a mistake for the error handler.
     */
    protected resolveErrorMessage(error: unknown): string {
        if (!(error instanceof HttpErrorResponse)) {
            throw error;
        }
        return ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed;
    }
}