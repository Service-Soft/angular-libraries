import { afterNextRender,
    Component,
    computed,
    DestroyRef,
    effect,
    inject,
    Injector,
    input,
    InputSignal,
    linkedSignal,
    output,
    OutputEmitterRef,
    resource,
    ResourceRef,
    Signal,
    signal,
    untracked,
    viewChild,
    WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons/faTrashCan';
import { ChangeSetsComponent, ChangeSetService } from '@service-soft/ngx-change-sets/change-sets';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { ProjectBoardService,
    ProjectDayUtilities,
    ProjectLabelColorUtilities,
    ProjectLabelView,
    ProjectRoleUtilities,
    ProjectsAlertsComponent,
    ProjectsViewDirective,
    ProjectTaskLabels } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent } from '@service-soft/ui/heading';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { LoadingDirective } from '@service-soft/ui/loading';
import { TabComponent, TabsComponent } from '@service-soft/ui/tabs';
import { ChangeSetEntity,
    ProjectBoardMessageModel,
    ProjectBoardModel,
    ProjectUserModel,
    TaskCommentModel,
    TaskCommentPageModel,
    TaskModel } from 'zibri-contract';

import { ProjectTaskDetails } from './project-task-details.entity';
import { ProjectTaskDetailsService } from './project-task-details.service';
import { TaskChangeSetService } from './task-change-set.service';
import { TaskCommentView } from './task-comment-view.model';
import { TaskCommentsComponent } from './task-comments.component';
import { TaskDetailsComponent } from './task-details.component';
import { TaskLinkView } from './task-link-view.model';
import { TaskSubtasksComponent } from './task-subtasks.component';

/**
 * The details of a task of the api of provideProjectsConfig: `<ngx-project-task [taskId]="id" />`.
 * Its title, its description as markdown, its due date, whom it is assigned to, its labels, its column and the task it
 * is a part of, its sub-tasks, its comments and its history, in the tabs Details, Comments and History. What the user
 * does follows their role on the project, which the api answers with the board of the project: a viewer reads, a
 * commenter also comments, an editor also deletes the task, adds sub-tasks and changes its fields, which are editable
 * right away and saved with one button, in an ngx-entity-editor. `dirty` says whether they have changes that weren't
 * saved, which a change of somebody else keeps; where both changed a field, it says what was saved meanwhile. What is projected into it shows beside its title, like a button closing a dialog. Everybody
 * changes and deletes the comments of their own, which `userId` tells apart, and an editor deletes any. The comments
 * and the task follow the changes of others live while `liveUpdates` of the config is on.
 */
@Component({
    selector: 'ngx-project-task',
    templateUrl: './project-task.component.html',
    imports: [
        IconComponent,
        BadgeComponent,
        ButtonComponent,
        ChangeSetsComponent,
        EmptyStateComponent,
        EntityEditorComponent,
        HeadingComponent,
        LoadingDirective,
        ProjectsAlertsComponent,
        TabComponent,
        TabsComponent,
        TaskCommentsComponent,
        TaskDetailsComponent,
        TaskSubtasksComponent
    ],
    // the services of the entities here rather than in the root, so they read with the ProjectsService of where it is used.
    providers: [
        ProjectBoardService,
        ProjectTaskDetailsService,
        TaskChangeSetService,
        { provide: ChangeSetService, useExisting: TaskChangeSetService }
    ],
    host: { class: 'block' }
})
export class ProjectTaskComponent extends ProjectsViewDirective {
    /**
     * The icon of the buttons that delete.
     */
    protected readonly deleteIcon: IconDefinition = faTrashCan;

    /**
     * The id of the task, like from the route with withComponentInputBinding.
     */
    readonly taskId: InputSignal<string> = input.required<string>();

    /**
     * The id of the user, whose own comments they change and delete. Without it, no comment is their own.
     */
    readonly userId: InputSignal<string | undefined> = input<string>();

    /**
     * Emits the task once the user deleted it, like to go back to its board.
     */
    readonly deleted: OutputEmitterRef<TaskModel> = output<TaskModel>();

    /**
     * The texts of the task.
     */
    protected readonly labels: ProjectTaskLabels = this.config.labels.task;

    /**
     * The board of the project of the task, with its columns, labels and the other tasks, kept up to date.
     */
    protected readonly boardService: ProjectBoardService = inject(ProjectBoardService);

    private readonly changeSetService: TaskChangeSetService = inject(TaskChangeSetService);

    private readonly injector: Injector = inject(Injector);

    /**
     * Loads the task with its change sets, and again after each change of it.
     */
    protected readonly taskResource: ResourceRef<TaskModel | undefined> = resource({
        params: () => this.taskId(),
        loader: async ({ params }) => await this.projectsService.resolveTask(params)
    });

    /**
     * The task, with its change sets, undefined until it loaded.
     */
    protected readonly task: WritableSignal<TaskModel | undefined> = linkedSignal(() => {
        return this.taskResource.hasValue() ? this.taskResource.value() : undefined;
    });

    /**
     * Whether the task couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.taskResource.error() != undefined);

    /**
     * Whether the task was deleted, by the user or by somebody else.
     */
    protected readonly taskDeleted: WritableSignal<boolean> = signal(false);

    private readonly projectId: Signal<string | undefined> = computed(() => this.task()?.projectId);

    private readonly usersResource: ResourceRef<ProjectUserModel[] | undefined> = resource({
        params: () => this.projectId(),
        loader: async ({ params }) => await this.projectsService.resolveProjectUsers(params)
    });

    /**
     * The users who see the project, to assign the task to.
     */
    protected readonly users: Signal<ProjectUserModel[]> = computed(() => {
        return this.usersResource.hasValue() ? this.usersResource.value() ?? [] : [];
    });

    /**
     * The board of the project.
     */
    protected readonly board: Signal<ProjectBoardModel | undefined> = this.boardService.board;

    /**
     * Whether the user changes the task: an editor of a project that isn't archived, by the role the api answers with
     * the board.
     */
    protected readonly editable: Signal<boolean> = computed(() => {
        return ProjectRoleUtilities.mayEdit(this.board()?.access.role, this.board()?.project);
    });

    /**
     * Whether the user writes comments: a commenter or an editor of a project that isn't archived.
     */
    protected readonly commentable: Signal<boolean> = computed(() => {
        return ProjectRoleUtilities.mayComment(this.board()?.access.role, this.board()?.project);
    });

    /**
     * The entity of the history, the task with its change sets.
     */
    protected readonly history: Signal<ChangeSetEntity | undefined> = computed(() => {
        const task: TaskModel | undefined = this.task();
        return task == undefined ? undefined : { id: task.id, changeSets: task.changeSets ?? [] };
    });

    /**
     * The url of the tasks, which the history gets but sends nothing to.
     */
    protected readonly tasksUrl: string = `${this.config.baseUrl ?? ''}/${this.config.paths.tasks}`;

    /**
     * The name of the column of the task.
     */
    protected readonly columnName: Signal<string | undefined> = computed(() => {
        return this.board()?.columns.find(column => column.id === this.task()?.columnId)?.name;
    });

    /**
     * The day the task is due on, like `2027-03-01`, or undefined without one.
     */
    protected readonly dueDay: Signal<string | undefined> = computed(() => {
        const dueOn: string | null | undefined = this.task()?.dueOn;
        return dueOn == undefined ? undefined : ProjectDayUtilities.getDayOf(dueOn);
    });

    /**
     * The day the task is due on as it shows, or undefined without one.
     */
    protected readonly due: Signal<string | undefined> = computed(() => {
        const dueDay: string | undefined = this.dueDay();
        return dueDay == undefined ? undefined : this.formatDay(dueDay);
    });

    /**
     * Whom the task is assigned to, by name, or undefined for nobody.
     */
    protected readonly assignees: Signal<string | undefined> = computed(() => {
        const users: ProjectUserModel[] = [...this.users(), ...this.board()?.users ?? []];
        const names: string[] = (this.task()?.assigneeIds ?? []).map(id => this.findUserName(users, id));
        return names.length ? new Intl.ListFormat(this.locale).format(names) : undefined;
    });

    /**
     * The labels of the task.
     */
    protected readonly taskLabels: Signal<ProjectLabelView[]> = computed(() => {
        const labelIds: string[] = this.task()?.labelIds ?? [];
        return (this.board()?.labels ?? [])
            .filter(label => labelIds.includes(label.id))
            .map(label => ({ id: label.id, name: label.name, color: ProjectLabelColorUtilities.findBadgeColor(label.color) }));
    });

    /**
     * The task the task is a part of, or undefined.
     */
    protected readonly parent: Signal<TaskLinkView | undefined> = computed(() => {
        const parent: TaskModel | undefined = this.board()?.tasks.find(task => task.id === this.task()?.parentTaskId);
        return parent == undefined ? undefined : this.toLink(parent);
    });

    /**
     * The tasks that are a part of the task.
     */
    protected readonly subtasks: Signal<TaskLinkView[]> = computed(() => {
        const taskId: string | undefined = this.task()?.id;
        return (this.board()?.tasks ?? [])
            .filter(task => task.parentTaskId != undefined && task.parentTaskId === taskId)
            .map(task => this.toLink(task));
    });

    /**
     * Saves the fields of the task.
     */
    protected readonly taskDetailsService: ProjectTaskDetailsService = inject(ProjectTaskDetailsService);

    /**
     * The fields of the task the editor changes, as the task loaded, also after a change of somebody else, which the
     * editor merges with what the user changed.
     */
    protected readonly details: Signal<ProjectTaskDetails | undefined> = computed(() => {
        const task: TaskModel | undefined = this.task();
        return task == undefined ? undefined : this.taskDetailsService.toDetails(task);
    });

    private readonly editor: Signal<EntityEditorComponent<ProjectTaskDetails> | undefined> = viewChild<
        EntityEditorComponent<ProjectTaskDetails>
    >(EntityEditorComponent);

    /**
     * Whether the form has changes that weren't saved, like to ask before a dialog it is in closes.
     */
    readonly dirty: Signal<boolean> = computed(() => this.editor()?.hasUnsavedChanges() ?? false);

    /**
     * The title of the sub-task to add.
     */
    protected readonly subtaskTitle: WritableSignal<string> = signal('');

    /**
     * The comment to write.
     */
    protected readonly newComment: WritableSignal<string> = signal('');

    /**
     * The id of the comment being changed, or undefined.
     */
    protected readonly editedCommentId: WritableSignal<string | undefined> = signal(undefined);

    /**
     * The new text of the comment being changed.
     */
    protected readonly editedCommentText: WritableSignal<string> = signal('');

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly comments: WritableSignal<TaskCommentModel[]> = signal([]);

    private readonly commentAuthors: WritableSignal<ProjectUserModel[]> = signal([]);

    private readonly commentTotal: WritableSignal<number> = signal(0);

    private commentPage: number = 0;

    /**
     * The comments loaded so far, the oldest first.
     */
    protected readonly commentViews: Signal<TaskCommentView[]> = computed(() => {
        const users: ProjectUserModel[] = [...this.commentAuthors(), ...this.users()];
        const userId: string | undefined = this.userId();
        const editor: boolean = this.editable();
        const writable: boolean = this.commentable();
        // the oldest first, also with a comment of a page that loaded later, or one that arrived live
        const comments: TaskCommentModel[] = [...this.comments()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        return comments.map(comment => {
            const own: boolean = userId != undefined && comment.authorId === userId;
            return {
                id: comment.id,
                byline: this.labels.commentedBy(this.findUserName(users, comment.authorId), this.formatDateTime(comment.createdAt)),
                edited: comment.editedAt != undefined,
                text: comment.text,
                editable: writable && own,
                deletable: writable && (own || editor)
            };
        });
    });

    /**
     * Whether the task has comments that aren't loaded yet.
     */
    protected readonly hasMoreComments: Signal<boolean> = computed(() => this.comments().length < this.commentTotal());

    /**
     * The label of the tab of the comments, with how many there are.
     */
    protected readonly commentsTab: Signal<string> = computed(() => this.labels.commentsTab(this.commentTotal()));

    constructor() {
        super();
        effect(() => {
            const projectId: string | undefined = this.projectId();
            if (projectId != undefined) {
                untracked(() => void this.boardService.open(projectId));
            }
        });
        effect(() => {
            const taskId: string = this.taskId();
            untracked(() => void this.loadComments(taskId, true));
        });
        effect(() => {
            if (this.usersResource.hasValue()) {
                this.changeSetService.setUsers(this.usersResource.value() ?? []);
            }
            else if (this.usersResource.error() != undefined) {
                this.changeSetService.setUsers([]);
            }
        });
        this.boardService.messages.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(message => this.receive(message));
    }

    /**
     * Loads the task with the change sets of the change the editor saved, and says it was saved.
     */
    protected saved(): void {
        this.taskResource.reload();
        // emptied first and set once that rendered, so screen readers announce a second save as well
        this.announcement.set('');
        afterNextRender(() => this.announcement.set(this.labels.saved), { injector: this.injector });
    }

    /**
     * Adds a sub-task, in the column of the task.
     */
    protected async addSubtask(): Promise<void> {
        const task: TaskModel | undefined = this.task();
        if (task == undefined) {
            return;
        }
        await this.change(async () => {
            const subtask: TaskModel = await this.projectsService.createTask(task.projectId, {
                columnId: task.columnId,
                title: this.subtaskTitle().trim(),
                parentTaskId: task.id
            });
            this.boardService.update(board => ({
                ...board,
                tasks: [...board.tasks.filter(candidate => candidate.id !== subtask.id), subtask]
            }));
            this.subtaskTitle.set('');
            return '';
        });
    }

    /**
     * Deletes the task from the question that confirms it.
     */
    protected async deleteTask(): Promise<void> {
        const task: TaskModel | undefined = this.task();
        if (task == undefined) {
            return;
        }
        this.announcement.set('');
        const deleted: boolean = await this.confirm(
            this.labels.deleteTaskQuestion,
            this.labels.deleteTaskWarning,
            this.commonLabels.delete,
            async () => await this.projectsService.deleteTask(task.id)
        );
        if (deleted) {
            this.taskDeleted.set(true);
            this.deleted.emit(task);
            this.announcement.set(this.labels.taskDeleted);
        }
    }

    /**
     * Writes the comment of the form.
     */
    protected async comment(): Promise<void> {
        await this.change(async taskId => {
            this.addComment(await this.projectsService.createComment(taskId, this.newComment().trim()));
            this.newComment.set('');
            return this.labels.commented;
        });
    }

    /**
     * Loads the next page of the comments.
     */
    protected async loadMoreComments(): Promise<void> {
        await this.loadComments(this.taskId(), false);
    }

    /**
     * Shows the form that changes a comment.
     * @param comment - The comment.
     */
    protected startEditingComment(comment: TaskCommentView): void {
        this.editedCommentId.set(comment.id);
        this.editedCommentText.set(comment.text);
    }

    /**
     * Hides the form that changes a comment, without saving it.
     */
    protected stopEditingComment(): void {
        this.editedCommentId.set(undefined);
    }

    /**
     * Saves the comment being changed.
     */
    protected async saveComment(): Promise<void> {
        const commentId: string | undefined = this.editedCommentId();
        if (commentId == undefined) {
            return;
        }
        await this.change(async () => {
            const comment: TaskCommentModel = await this.projectsService.updateComment(commentId, this.editedCommentText().trim());
            this.comments.update(comments => comments.map(candidate => candidate.id === comment.id ? comment : candidate));
            this.editedCommentId.set(undefined);
            return '';
        });
    }

    /**
     * Deletes a comment from the question that confirms it.
     * @param comment - The comment.
     */
    protected async deleteComment(comment: TaskCommentView): Promise<void> {
        this.announcement.set('');
        const deleted: boolean = await this.confirm(
            this.labels.deleteCommentQuestion,
            comment.text,
            this.commonLabels.delete,
            async () => await this.projectsService.deleteComment(comment.id)
        );
        if (deleted) {
            this.removeComment(comment.id);
        }
    }

    // a change of the task: what the api refuses goes to the error handler, what it does is announced
    private async change(send: (taskId: string) => Promise<string>): Promise<void> {
        this.announcement.set('');
        try {
            this.announcement.set(await send(this.taskId()));
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
    }

    private async loadComments(taskId: string, fromStart: boolean): Promise<void> {
        const page: number = fromStart ? 1 : this.commentPage + 1;
        if (fromStart) {
            this.comments.set([]);
            this.commentTotal.set(0);
        }
        try {
            const result: TaskCommentPageModel = await this.projectsService.resolveComments(taskId, page, this.config.commentPageSize);
            if (taskId !== this.taskId()) {
                return;
            }
            this.commentPage = page;
            this.commentAuthors.update(users => [...users, ...result.users]);
            this.comments.update(comments => {
                return [...comments, ...result.items.filter(item => !comments.some(comment => comment.id === item.id))];
            });
            this.commentTotal.set(result.totalAmount);
        }
        catch {
            // the comments stay as they are, the task says when it couldn't be loaded
        }
    }

    private receive(message: ProjectBoardMessageModel): void {
        const taskId: string = this.taskId();
        switch (message.type) {
            case 'task-updated':
            case 'task-moved': {
                // the form keeps what the user changed, see fillForm
                if (message.task.id === taskId) {
                    this.taskResource.reload();
                }
                return;
            }
            case 'task-deleted': {
                this.taskDeleted.update(deleted => deleted || message.taskId === taskId);
                return;
            }
            case 'comment-created': {
                if (message.comment.taskId === taskId) {
                    this.addComment(message.comment);
                }
                return;
            }
            case 'comment-updated': {
                this.comments.update(comments => comments.map(comment => comment.id === message.comment.id ? message.comment : comment));
                return;
            }
            case 'comment-deleted': {
                if (message.taskId === taskId) {
                    this.removeComment(message.commentId);
                }
                return;
            }
            // the changes of the project, its columns and labels show through the board
            case 'project-updated':
            case 'project-deleted':
            case 'task-created':
            case 'column-created':
            case 'column-updated':
            case 'column-deleted':
            case 'label-created':
            case 'label-updated':
            case 'label-deleted': {
                return;
            }
        }
    }

    // a comment of this app arrives as its answer and live, and is added once
    private addComment(comment: TaskCommentModel): void {
        if (this.comments().some(candidate => candidate.id === comment.id)) {
            return;
        }
        this.comments.update(comments => [...comments, comment]);
        this.commentTotal.update(total => total + 1);
    }

    private removeComment(commentId: string): void {
        if (!this.comments().some(comment => comment.id === commentId)) {
            return;
        }
        this.comments.update(comments => comments.filter(comment => comment.id !== commentId));
        this.commentTotal.update(total => Math.max(0, total - 1));
    }

    private toLink(task: TaskModel): TaskLinkView {
        return { id: task.id, title: task.title, link: this.getTaskLink(task) };
    }
}