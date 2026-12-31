import { Directive, ErrorHandler, inject, LOCALE_ID } from '@angular/core';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { HeadingLevel, HeadingUtilities } from '@service-soft/ui/heading';
import { ProjectUserModel, SharedUserModel, TaskModel } from 'zibri-contract';

import { ProjectDayUtilities } from './project-day.utilities';
import { ProjectsCommonLabels } from './projects-common-labels.model';
import { ProjectsConfig } from './projects-config.model';
import { PROJECTS_CONFIG } from './projects-config.provider';
import { ProjectsService } from './projects.service';

/**
 * What the views of the projects share: the config, the service, writing days and moments in the language of the app,
 * the names of users, the links to projects and tasks, the questions before deleting, and the ErrorHandler of the app,
 * which the changes the api refuses go to. The tree, the board, the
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
    protected readonly sectionLevel: HeadingLevel = HeadingUtilities.resolveSubLevel(this.config.headingLevel);

    /**
     * The level of the headings inside of the sections of the view.
     */
    protected readonly subsectionLevel: HeadingLevel = HeadingUtilities.resolveSubLevel(this.sectionLevel);

    /**
     * The ErrorHandler of the app, which the changes the api refuses go to.
     */
    protected readonly errorHandler: ErrorHandler = inject(ErrorHandler);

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
     * Asks before something is deleted or ended, with the cancel button first, and does it from the question: it stays
     * open while the request runs, and while the api refuses it, which goes to the ErrorHandler of the app.
     * @param title - The question.
     * @param paragraph - What it does.
     * @param confirmButtonLabel - The button that does it.
     * @param run - The request that does it, if it takes one.
     * @returns Whether the user confirmed it, and it was done.
     */
    protected async confirm(title: string, paragraph: string, confirmButtonLabel: string, run?: () => Promise<unknown>): Promise<boolean> {
        return await this.dialogService.confirm(ConfirmDialogComponent, {
            title,
            paragraphs: [paragraph],
            confirmButtonLabel,
            cancelButtonLabel: this.commonLabels.cancel,
            confirmButtonColor: 'error',
            run
        });
    }
}