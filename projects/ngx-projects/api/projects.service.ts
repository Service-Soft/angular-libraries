import { HttpClient } from '@angular/common/http';
import { inject, Injector, Service, Signal, signal, WritableSignal } from '@angular/core';
import { WebsocketReplay, WebsocketService } from '@service-soft/ngx-websocket/websocket';
import { firstValueFrom, Observable } from 'rxjs';
import { NewProjectColumnModel, NewProjectModel, NewProjectShareModel, NewRecurringTaskModel, NewTaskLabelModel, NewTaskModel, PaginationResult, PROJECT_BOARD_WEBSOCKET_EVENT, ProjectBoardMessageModel, ProjectBoardModel, ProjectBoardSubscriptionModel, ProjectCalendarModel, ProjectChangeModel, ProjectColumnChangeModel, ProjectColumnModel, ProjectColumnMoveModel, ProjectModel, ProjectQueryModel, ProjectRole, ProjectShareModel, ProjectShareResultModel, ProjectUserModel, ProjectWithAccessModel, ProjectWithSummaryModel, RecurringTaskChangeModel, RecurringTaskModel, TaskChangeModel, TaskCommentModel, TaskCommentPageModel, TaskLabelChangeModel, TaskLabelModel, TaskModel, TaskMoveModel, TaskQueryModel, WorkingCalendarChangeModel } from 'zibri-contract';

import { ProjectsConfig } from './projects-config.model';
import { PROJECTS_CONFIG } from './projects-config.provider';

/**
 * The query of a request.
 */
type ProjectsParams = Record<string, string | number | boolean>;

/**
 * The subscription to a board: how many views hold it, and the request that subscribed.
 */
type BoardSubscription = {
    /**
     * How many views hold it.
     */
    count: number,
    /**
     * The request that subscribed.
     */
    sent: Promise<unknown>
};

/**
 * The most rows a page of the api holds, which the lists that load every page ask for.
 */
const MAX_LIMIT: number = 100;

/**
 * Sends the requests of the projects routes at the baseUrl of provideProjectsConfig, like `GET /` for a page of the
 * projects, `GET /:projectId/board` for a board and `POST /tasks/:taskId/move` to move a task, and subscribes to the
 * live changes of boards through the WebsocketService of ngx-websocket. It answers the models of zibri-contract, whose
 * dates are the strings of json. It needs HttpClient, from provideHttpClient.
 */
@Service()
export class ProjectsService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    private readonly injector: Injector = inject(Injector);

    private readonly revisionSignal: WritableSignal<number> = signal(0);

    private readonly boardSubscriptions: Map<string, BoardSubscription> = new Map();

    /**
     * Counts the projects this service created, changed, archived, brought back and deleted. Read it in the params of a
     * resource of projects, which then loads again after every change of the app, like the tree does.
     */
    readonly revision: Signal<number> = this.revisionSignal.asReadonly();

    /**
     * Loads a page of the projects the caller sees, by name.
     * @param query - The page, and the parent, the search and whether archived projects are listed.
     * @returns The projects of the page, each with what is open on it, and how many there are on all pages together.
     */
    async resolveProjects(query: ProjectQueryModel): Promise<PaginationResult<ProjectWithSummaryModel>> {
        const { page, limit, parentId, search, includeArchived } = query;
        const params: ProjectsParams = {
            page,
            limit,
            ...parentId == undefined ? {} : { parentId },
            ...search == undefined || search === '' ? {} : { search },
            ...includeArchived === true ? { includeArchived } : {}
        };
        return await firstValueFrom(this.http.get<PaginationResult<ProjectWithSummaryModel>>(this.resolveUrl(), { params }));
    }

    /**
     * Loads every project the caller sees, on every page, at any depth.
     * @param includeArchived - Whether archived projects are listed as well.
     * @returns The projects, by name, each with what is open on it.
     */
    async resolveAllProjects(includeArchived: boolean): Promise<ProjectWithSummaryModel[]> {
        const projects: ProjectWithSummaryModel[] = [];
        for (let page: number = 1; ; page++) {
            const result: PaginationResult<ProjectWithSummaryModel> = await this.resolveProjects({
                page,
                limit: MAX_LIMIT,
                includeArchived
            });
            projects.push(...result.items);
            if (!result.items.length || projects.length >= result.totalAmount) {
                return projects;
            }
        }
    }

    /**
     * Loads a project, with what the caller may do on it.
     * @param projectId - Its id.
     * @returns The project, with the role of the caller in its access.
     */
    async resolveProject(projectId: string): Promise<ProjectWithAccessModel> {
        return await firstValueFrom(this.http.get<ProjectWithAccessModel>(this.resolveUrl(projectId)));
    }

    /**
     * Creates a project, at the top or below its parent.
     * @param project - The project.
     * @returns The project created.
     */
    async createProject(project: NewProjectModel): Promise<ProjectModel> {
        return this.counted(await firstValueFrom(this.http.post<ProjectModel>(this.resolveUrl(), project)));
    }

    /**
     * Changes a project, like its name or its parent.
     * @param projectId - Its id.
     * @param change - What changes.
     * @returns The project changed.
     */
    async updateProject(projectId: string, change: ProjectChangeModel): Promise<ProjectModel> {
        return this.counted(await firstValueFrom(this.http.patch<ProjectModel>(this.resolveUrl(projectId), change)));
    }

    /**
     * Archives a project and the projects below it. Rejects with the error of the request when the api refuses it.
     * @param projectId - Its id.
     * @returns The project archived.
     */
    async archiveProject(projectId: string): Promise<ProjectModel> {
        const url: string = this.resolveUrl(projectId, this.config.paths.archive);
        return this.counted(await firstValueFrom(this.http.post<ProjectModel>(url, {})));
    }

    /**
     * Brings a project back with the projects below it that were archived with it. Rejects with the error of the
     * request when the api refuses it, like for a project below one that is archived.
     * @param projectId - Its id.
     * @returns The project brought back.
     */
    async unarchiveProject(projectId: string): Promise<ProjectModel> {
        return this.counted(await firstValueFrom(this.http.delete<ProjectModel>(this.resolveUrl(projectId, this.config.paths.archive))));
    }

    /**
     * Deletes a project with the projects below it, their boards, comments and shares.
     * @param projectId - Its id.
     */
    async deleteProject(projectId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(projectId)));
        this.revisionSignal.update(revision => revision + 1);
    }

    /**
     * Loads the board of a project.
     * @param projectId - The id of the project.
     * @returns The project, its columns, labels and tasks, and the users the tasks are assigned to.
     */
    async resolveBoard(projectId: string): Promise<ProjectBoardModel> {
        return await firstValueFrom(this.http.get<ProjectBoardModel>(this.resolveUrl(projectId, this.config.paths.board)));
    }

    /**
     * Loads the users who see a project, to assign a task to one of them.
     * @param projectId - The id of the project.
     * @returns The users, by name, with their email only for a caller who sees every project.
     */
    async resolveProjectUsers(projectId: string): Promise<ProjectUserModel[]> {
        return await firstValueFrom(this.http.get<ProjectUserModel[]>(this.resolveUrl(projectId, this.config.paths.users)));
    }

    /**
     * Adds a column to the board of a project.
     * @param projectId - The id of the project.
     * @param column - The column, and the one to put it after.
     * @returns The column added.
     */
    async createColumn(projectId: string, column: NewProjectColumnModel): Promise<ProjectColumnModel> {
        return await firstValueFrom(this.http.post<ProjectColumnModel>(this.resolveUrl(projectId, this.config.paths.columns), column));
    }

    /**
     * Renames a column or changes whether its tasks are done.
     * @param columnId - The id of the column.
     * @param change - What changes.
     * @returns The column changed.
     */
    async updateColumn(columnId: string, change: ProjectColumnChangeModel): Promise<ProjectColumnModel> {
        return await firstValueFrom(this.http.patch<ProjectColumnModel>(this.resolveUrl(this.config.paths.columns, columnId), change));
    }

    /**
     * Moves a column on its board.
     * @param columnId - The id of the column.
     * @param move - The column to put it after.
     * @returns The column moved.
     */
    async moveColumn(columnId: string, move: ProjectColumnMoveModel): Promise<ProjectColumnModel> {
        const url: string = this.resolveUrl(this.config.paths.columns, columnId, this.config.paths.move);
        return await firstValueFrom(this.http.post<ProjectColumnModel>(url, move));
    }

    /**
     * Deletes a column that holds no task. Rejects with the error of the request for one that holds tasks.
     * @param columnId - The id of the column.
     */
    async deleteColumn(columnId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(this.config.paths.columns, columnId)));
    }

    /**
     * Creates a task in a column of a project.
     * @param projectId - The id of the project.
     * @param task - The task, and the one to put it after.
     * @returns The task created.
     */
    async createTask(projectId: string, task: NewTaskModel): Promise<TaskModel> {
        return await firstValueFrom(this.http.post<TaskModel>(this.resolveUrl(projectId, this.config.paths.tasks), task));
    }

    /**
     * Loads a task with its change sets.
     * @param taskId - The id of the task.
     * @returns The task, with its change sets, oldest first.
     */
    async resolveTask(taskId: string): Promise<TaskModel> {
        return await firstValueFrom(this.http.get<TaskModel>(this.resolveUrl(this.config.paths.tasks, taskId)));
    }

    /**
     * Loads a page of the tasks of the projects the caller sees, the soonest due first, such as the open tasks of a
     * dashboard with `done: false`.
     * @param query - The page, and the project, the search, the assignee, whether they are done and whether the tasks of
     * archived projects are listed.
     * @returns The tasks of the page, and how many there are on all pages together.
     */
    async resolveTasks(query: TaskQueryModel): Promise<PaginationResult<TaskModel>> {
        const { page, limit, projectId, search, assigneeId, done, includeArchived } = query;
        const params: ProjectsParams = {
            page,
            limit,
            ...projectId == undefined ? {} : { projectId },
            ...search == undefined || search === '' ? {} : { search },
            ...assigneeId == undefined ? {} : { assigneeId },
            ...done == undefined ? {} : { done },
            ...includeArchived === true ? { includeArchived } : {}
        };
        return await firstValueFrom(this.http.get<PaginationResult<TaskModel>>(this.resolveUrl(this.config.paths.tasks), { params }));
    }

    /**
     * Changes a task, like its title, due date, assignees or labels.
     * @param taskId - The id of the task.
     * @param change - What changes.
     * @returns The task changed.
     */
    async updateTask(taskId: string, change: TaskChangeModel): Promise<TaskModel> {
        return await firstValueFrom(this.http.patch<TaskModel>(this.resolveUrl(this.config.paths.tasks, taskId), change));
    }

    /**
     * Moves a task into a column of its project and to its place there, in one request.
     * @param taskId - The id of the task.
     * @param move - The column, and the task to put it after.
     * @returns The task moved.
     */
    async moveTask(taskId: string, move: TaskMoveModel): Promise<TaskModel> {
        const url: string = this.resolveUrl(this.config.paths.tasks, taskId, this.config.paths.move);
        return await firstValueFrom(this.http.post<TaskModel>(url, move));
    }

    /**
     * Deletes a task with its comments.
     * @param taskId - The id of the task.
     */
    async deleteTask(taskId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(this.config.paths.tasks, taskId)));
    }

    /**
     * Adds a label to a project.
     * @param projectId - The id of the project.
     * @param label - Its name and color.
     * @returns The label added.
     */
    async createLabel(projectId: string, label: NewTaskLabelModel): Promise<TaskLabelModel> {
        return await firstValueFrom(this.http.post<TaskLabelModel>(this.resolveUrl(projectId, this.config.paths.labels), label));
    }

    /**
     * Changes a label.
     * @param labelId - The id of the label.
     * @param change - What changes.
     * @returns The label changed.
     */
    async updateLabel(labelId: string, change: TaskLabelChangeModel): Promise<TaskLabelModel> {
        return await firstValueFrom(this.http.patch<TaskLabelModel>(this.resolveUrl(this.config.paths.labels, labelId), change));
    }

    /**
     * Deletes a label, which is taken off every task carrying it.
     * @param labelId - The id of the label.
     */
    async deleteLabel(labelId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(this.config.paths.labels, labelId)));
    }

    /**
     * Loads a page of the comments on a task, the oldest first.
     * @param taskId - The id of the task.
     * @param page - The page, counting from 1.
     * @param limit - How many comments a page holds.
     * @returns The comments of the page with their authors, and how many the task has.
     */
    async resolveComments(taskId: string, page: number, limit: number): Promise<TaskCommentPageModel> {
        const url: string = this.resolveUrl(this.config.paths.tasks, taskId, this.config.paths.comments);
        return await firstValueFrom(this.http.get<TaskCommentPageModel>(url, { params: { page, limit } }));
    }

    /**
     * Writes a comment on a task as the caller.
     * @param taskId - The id of the task.
     * @param text - What it says, as markdown.
     * @returns The comment written.
     */
    async createComment(taskId: string, text: string): Promise<TaskCommentModel> {
        const url: string = this.resolveUrl(this.config.paths.tasks, taskId, this.config.paths.comments);
        return await firstValueFrom(this.http.post<TaskCommentModel>(url, { text }));
    }

    /**
     * Changes the text of a comment of the caller's own.
     * @param commentId - The id of the comment.
     * @param text - What it says now, as markdown.
     * @returns The comment changed.
     */
    async updateComment(commentId: string, text: string): Promise<TaskCommentModel> {
        return await firstValueFrom(this.http.patch<TaskCommentModel>(this.resolveUrl(this.config.paths.comments, commentId), { text }));
    }

    /**
     * Deletes a comment of the caller's own, or any comment for an editor.
     * @param commentId - The id of the comment.
     */
    async deleteComment(commentId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(this.config.paths.comments, commentId)));
    }

    /**
     * Loads the shares of a project itself, without those of the projects above it.
     * @param projectId - The id of the project.
     * @returns The shares, each with its user.
     */
    async resolveShares(projectId: string): Promise<ProjectShareModel[]> {
        return await firstValueFrom(this.http.get<ProjectShareModel[]>(this.resolveUrl(projectId, this.config.paths.shares)));
    }

    /**
     * Shares a project with a member of the tenant in a role, or changes the role of its share.
     * @param projectId - The id of the project.
     * @param userId - The id of the member.
     * @param role - The role.
     * @returns The share.
     */
    async shareWithMember(projectId: string, userId: string, role: ProjectRole): Promise<ProjectShareModel> {
        const url: string = this.resolveUrl(projectId, this.config.paths.shares, userId);
        return await firstValueFrom(this.http.put<ProjectShareModel>(url, { role }));
    }

    /**
     * Shares a project by email: at once with the member the email belongs to, else by an invitation into the tenant,
     * which creates the share once it is accepted.
     * @param projectId - The id of the project.
     * @param share - The email, the name, the role and whether the guest logs in without a password.
     * @returns The share, or the id of the invitation sent.
     */
    async shareByEmail(projectId: string, share: NewProjectShareModel): Promise<ProjectShareResultModel> {
        return await firstValueFrom(this.http.post<ProjectShareResultModel>(this.resolveUrl(projectId, this.config.paths.shares), share));
    }

    /**
     * Ends the share of a project with a user.
     * @param projectId - The id of the project.
     * @param userId - The id of the user.
     */
    async unshare(projectId: string, userId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(projectId, this.config.paths.shares, userId)));
    }

    /**
     * Loads the recurring tasks of a project.
     * @param projectId - The id of the project.
     * @returns The recurring tasks, by title.
     */
    async resolveRecurringTasks(projectId: string): Promise<RecurringTaskModel[]> {
        return await firstValueFrom(this.http.get<RecurringTaskModel[]>(this.resolveUrl(projectId, this.config.paths.recurringTasks)));
    }

    /**
     * Creates a recurring task in a project.
     * @param projectId - The id of the project.
     * @param recurringTask - The template of its occurrences and when they are due.
     * @returns The recurring task created.
     */
    async createRecurringTask(projectId: string, recurringTask: NewRecurringTaskModel): Promise<RecurringTaskModel> {
        const url: string = this.resolveUrl(projectId, this.config.paths.recurringTasks);
        return await firstValueFrom(this.http.post<RecurringTaskModel>(url, recurringTask));
    }

    /**
     * Changes a recurring task, pauses it or brings it back.
     * @param recurringTaskId - Its id.
     * @param change - What changes.
     * @returns The recurring task changed.
     */
    async updateRecurringTask(recurringTaskId: string, change: RecurringTaskChangeModel): Promise<RecurringTaskModel> {
        const url: string = this.resolveUrl(this.config.paths.recurringTasks, recurringTaskId);
        return await firstValueFrom(this.http.patch<RecurringTaskModel>(url, change));
    }

    /**
     * Deletes a recurring task. The tasks created for it stay.
     * @param recurringTaskId - Its id.
     */
    async deleteRecurringTask(recurringTaskId: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(this.config.paths.recurringTasks, recurringTaskId)));
    }

    /**
     * Loads the working calendar of a project, or of the tenant.
     * @param projectId - The id of the project, or undefined for the tenant.
     * @returns What it sets itself, and what applies.
     */
    async resolveCalendar(projectId: string | undefined): Promise<ProjectCalendarModel> {
        return await firstValueFrom(this.http.get<ProjectCalendarModel>(this.resolveCalendarUrl(projectId)));
    }

    /**
     * Changes the working calendar of a project, or of the tenant. A null takes the value from above again.
     * @param projectId - The id of the project, or undefined for the tenant.
     * @param change - What changes.
     * @returns What it sets itself now, and what applies.
     */
    async updateCalendar(projectId: string | undefined, change: WorkingCalendarChangeModel): Promise<ProjectCalendarModel> {
        return await firstValueFrom(this.http.patch<ProjectCalendarModel>(this.resolveCalendarUrl(projectId), change));
    }

    /**
     * Subscribes to the live changes of the board of a project, which listenToBoards then hands over. Rejects with a
     * WebsocketAnswerError of ngx-websocket when the api refuses it, like with 404 for a project the user doesn't see.
     * The views of a board subscribe to it each, like the board and a task open over it, and the api is sent the first
     * subscription only, which a later one waits for.
     * @param projectId - The id of the project.
     */
    async subscribeToBoard(projectId: string): Promise<void> {
        const existing: BoardSubscription | undefined = this.boardSubscriptions.get(projectId);
        if (existing != undefined) {
            existing.count += 1;
            await existing.sent;
            return;
        }
        const subscription: ProjectBoardSubscriptionModel = { projectId };
        const sent: Promise<unknown> = this.resolveWebsocket()
            .send<ProjectBoardSubscriptionModel>(`${this.config.websocketEventPrefix}subscribe`, subscription);
        // awaited right away below, so a rejection is never unhandled; the subscriptions waiting for it see it themselves
        this.boardSubscriptions.set(projectId, { count: 1, sent });
        await sent;
    }

    /**
     * Ends a subscription to the live changes of the board of a project. The api is sent the end of the last one only,
     * so the other views of the board stay live.
     * @param projectId - The id of the project.
     */
    async unsubscribeFromBoard(projectId: string): Promise<void> {
        const existing: BoardSubscription | undefined = this.boardSubscriptions.get(projectId);
        if (existing != undefined && existing.count > 1) {
            existing.count -= 1;
            return;
        }
        this.boardSubscriptions.delete(projectId);
        const subscription: ProjectBoardSubscriptionModel = { projectId };
        await this.resolveWebsocket().send<ProjectBoardSubscriptionModel>(`${this.config.websocketEventPrefix}unsubscribe`, subscription);
    }

    /**
     * Listens to the changes of every board subscribed to.
     * @returns The changes, each naming the project of its board.
     */
    listenToBoards(): Observable<ProjectBoardMessageModel> {
        return this.resolveWebsocket().listen<ProjectBoardMessageModel>(PROJECT_BOARD_WEBSOCKET_EVENT);
    }

    /**
     * Emits when the websocket couldn't send every change missed while it was away, so the boards are to be loaded again.
     * @returns An observable of each time.
     */
    listenToLostChanges(): Observable<WebsocketReplay> {
        return this.resolveWebsocket().replayIncomplete;
    }

    // injected once a board goes live, so an app without live updates needs no config of the websocket
    private resolveWebsocket(): WebsocketService {
        return this.injector.get(WebsocketService);
    }

    private counted(project: ProjectModel): ProjectModel {
        this.revisionSignal.update(revision => revision + 1);
        return project;
    }

    private resolveCalendarUrl(projectId: string | undefined): string {
        return projectId == undefined
            ? this.resolveUrl(this.config.paths.calendar)
            : this.resolveUrl(projectId, this.config.paths.calendar);
    }

    // the paths are the config's as they are, every other segment is an id, which is encoded.
    /**
     * Resolves the url of the projects, like the baseUrl of an EntityService of them.
     * @returns The url.
     */
    resolveProjectsUrl(): string {
        return this.resolveUrl();
    }

    /**
     * Resolves the url of the columns of every board, like the baseUrl of an EntityService of them.
     * @returns The url.
     */
    resolveColumnsUrl(): string {
        return this.resolveUrl(this.config.paths.columns);
    }

    /**
     * Resolves the url of the tasks of every project, like the baseUrl of an EntityService of them.
     * @returns The url.
     */
    resolveTasksUrl(): string {
        return this.resolveUrl(this.config.paths.tasks);
    }

    /**
     * Resolves the url of a recurring task without its id, like the baseUrl of an EntityService of them.
     * @returns The url.
     */
    resolveRecurringTasksUrl(): string {
        return this.resolveUrl(this.config.paths.recurringTasks);
    }

    private resolveUrl(...segments: string[]): string {
        const base: string | undefined = this.config.baseUrl;
        if (base == undefined) {
            throw new Error('The ProjectsService needs the url of the projects routes of your api. '
                + 'Add provideProjectsConfig({ baseUrl }) to the providers of your app.');
        }
        const paths: string[] = Object.values(this.config.paths);
        return [base, ...segments.map(segment => paths.includes(segment) ? segment : encodeURIComponent(segment))].join('/');
    }
}