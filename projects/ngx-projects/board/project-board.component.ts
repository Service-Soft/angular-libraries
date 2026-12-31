import { afterRenderEffect, Component, computed, effect, inject, Injector, input, InputSignal, Signal, signal, untracked, viewChild, WritableSignal } from '@angular/core';
import { Router } from '@angular/router';
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark';
import { EntityDialogService } from '@service-soft/ngx-entity/dialog';
import { ProjectBoardLabels,
    ProjectBoardService,
    ProjectBoardUtilities,
    ProjectDayUtilities,
    ProjectLabelColorUtilities,
    ProjectRoleUtilities,
    ProjectsAlertsComponent,
    ProjectsViewDirective,
    ProjectTaskLabels } from '@service-soft/ngx-projects/api';
import { ProjectTaskComponent } from '@service-soft/ngx-projects/task';
import { BoardColumn, BoardComponent, BoardMove } from '@service-soft/ui/board';
import { ButtonComponent } from '@service-soft/ui/button';
import { DialogComponent } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { FormComponent } from '@service-soft/ui/form';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ProjectBoardModel, ProjectColumnModel, TaskModel, ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

import { ProjectBoardColumnHeaderComponent } from './project-board-column-header.component';
import { ProjectBoardHeaderComponent } from './project-board-header.component';
import { ProjectColumn } from './project-column.entity';
import { ProjectColumnService } from './project-column.service';
import { ProjectTaskCardComponent } from './project-task-card.component';
import { TaskCardView } from './task-card-view.model';

/**
 * The board of a project of the api of provideProjectsConfig: `<ngx-project-board [projectId]="id" />`.
 * Its columns with the tasks as cards: each with its title, which opens the task in a dialog over the board, its due date, the
 * names of whom it is assigned to and its labels. An editor of a project that isn't archived, by the role the api
 * answers with the board, moves the tasks by pointer, by keyboard or by the menu of a card, each a single request, and
 * adds, renames, moves, marks as done and deletes columns and adds tasks; anybody else reads. The board follows the changes of others live while
 * `liveUpdates` of the config is on.
 */
@Component({
    selector: 'ngx-project-board',
    templateUrl: './project-board.component.html',
    imports: [
        IconComponent,
        BoardComponent,
        ButtonComponent,
        DialogComponent,
        EmptyStateComponent,
        FormComponent,
        InputStringComponent,
        LoadingDirective,
        ProjectBoardColumnHeaderComponent,
        ProjectBoardHeaderComponent,
        ProjectsAlertsComponent,
        ProjectTaskCardComponent,
        ProjectTaskComponent
    ],
    // the services of the entities here rather than in the root, so they read with the ProjectsService of where it is used.
    providers: [ProjectBoardService, ProjectColumnService],
    host: { class: 'block' }
})
export class ProjectBoardComponent extends ProjectsViewDirective {
    /**
     * The icon of the button that closes the dialog.
     */
    protected readonly closeIcon: IconDefinition = faXmark;

    /**
     * The id of the project, like from the route with withComponentInputBinding.
     */
    readonly projectId: InputSignal<string> = input.required<string>();

    /**
     * The id of the task open in a dialog over the board, like from the route `<taskPath>/:taskId` of `PROJECT_BOARD_ROUTE`
     * with withComponentInputBinding. Closing the dialog goes to the board.
     */
    readonly taskId: InputSignal<string | undefined> = input<string>();

    /**
     * The id of the user, whose own comments they change and delete in the task open over the board.
     */
    readonly userId: InputSignal<string | undefined> = input<string>();

    /**
     * The board of the project, kept up to date.
     */
    protected readonly boardService: ProjectBoardService = inject(ProjectBoardService);

    /**
     * The texts of the board.
     */
    protected readonly labels: ProjectBoardLabels = this.config.labels.board;

    /**
     * The longest name of a column and title of a task.
     */
    protected readonly limits: typeof ZIBRI_PROJECTS_LIMITS = ZIBRI_PROJECTS_LIMITS;

    /**
     * The board, undefined until it loaded.
     */
    protected readonly board: Signal<ProjectBoardModel | undefined> = this.boardService.board;

    /**
     * Whether the user changes the board: an editor of a project that isn't archived, by the role the api answers with
     * the board.
     */
    protected readonly editable: Signal<boolean> = computed(() => {
        return ProjectRoleUtilities.mayEdit(this.board()?.access.role, this.board()?.project);
    });

    /**
     * The name of the board, read by screen readers once it scrolls.
     */
    protected readonly boardLabel: Signal<string> = computed(() => this.labels.board(this.board()?.project.name ?? ''));

    /**
     * The columns of the board by their id.
     */
    protected readonly columnsById: Signal<Map<string, ProjectColumnModel>> = computed(() => {
        return new Map((this.board()?.columns ?? []).map(column => [column.id, column]));
    });

    /**
     * The columns with the cards of their tasks, in their order.
     */
    protected readonly columns: Signal<BoardColumn<TaskCardView>[]> = computed(() => {
        const board: ProjectBoardModel | undefined = this.board();
        if (board == undefined) {
            return [];
        }
        // the day of whoever looks at the board: a task due yesterday is overdue wherever they are
        const today: string = ProjectDayUtilities.getToday();
        return board.columns.map(column => ({
            key: column.id,
            label: column.name,
            items: ProjectBoardUtilities.findColumnTasks(board, column.id).map(task => this.toCard(board, task, column.isDone, today))
        }));
    });

    /**
     * The titles of the tasks to add, by the id of their column.
     */
    protected readonly newTaskTitles: WritableSignal<Record<string, string>> = signal({});

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly entityDialogService: EntityDialogService = inject(EntityDialogService);

    // the forms of the dialogs inject from it, so they find what is provided here and on the route.
    private readonly injector: Injector = inject(Injector);

    private readonly columnService: ProjectColumnService = inject(ProjectColumnService);

    /**
     * The texts of the task open over the board.
     */
    protected readonly taskLabels: ProjectTaskLabels = this.config.labels.task;

    /**
     * The name of the dialog of the task open over the board: the title of the task, as the board has it, so the dialog
     * has it before the task loaded, and a name for every task until the board loaded.
     */
    protected readonly openTaskTitle: Signal<string> = computed(() => {
        return this.board()?.tasks.find(task => task.id === this.taskId())?.title ?? this.labels.taskDialog;
    });

    /**
     * Whether the task open over the board has changes that weren't saved, which are asked about before it closes.
     */
    protected readonly taskDirty: Signal<boolean> = computed(() => this.openTask()?.dirty() ?? false);

    private readonly taskDialog: Signal<DialogComponent> = viewChild.required<DialogComponent>('taskDialog');

    // by its name, as the class itself would load the task with the board, which the template defers until a task opens
    private readonly openTask: Signal<ProjectTaskComponent | undefined> = viewChild<ProjectTaskComponent>('openTask');

    private readonly router: Router = inject(Router);

    private taskDialogOpen: boolean = false;

    constructor() {
        super();
        effect(() => {
            const projectId: string = this.projectId();
            untracked(() => void this.boardService.open(projectId));
        });
        // after rendering, as the dialog is a child of the view
        afterRenderEffect(() => {
            const open: boolean = this.taskId() != undefined;
            if (open === this.taskDialogOpen) {
                return;
            }
            this.taskDialogOpen = open;
            if (open) {
                this.taskDialog().open();
            }
            else {
                this.taskDialog().close();
            }
        });
    }

    /**
     * Closes the task open over the board, after asking when it has changes that weren't saved.
     */
    protected async closeTask(): Promise<void> {
        if (!await this.resolveMayLeaveTask()) {
            return;
        }
        this.taskDialog().close();
    }

    /**
     * Whether the user may leave the task open over the board, like for another task or with the back button of the
     * browser: right away without one, or without changes that weren't saved, and otherwise once they discard them.
     * `PROJECT_BOARD_ROUTE` asks it before the router leaves the task.
     * @returns Whether the user may leave the task.
     */
    async resolveMayLeaveTask(): Promise<boolean> {
        // a dialog closed by its button or by escape asked already, and the task of a closed dialog is no longer shown
        return !this.taskDialogOpen
            || !this.taskDirty()
            || await this.confirm(this.taskLabels.discardQuestion, this.taskLabels.discardWarning, this.taskLabels.discard);
    }

    /**
     * Asks before escape closes a task with changes that weren't saved, which the dialog leaves open then.
     * @param event - The keydown of escape inside the task.
     */
    protected async closeTaskOnEscape(event: Event): Promise<void> {
        // escape closes what is open on top first, like the calendar of the due date, a popover inside the task, which the
        // focus is in then, or the list of a select, which handles the key itself. The dialog stays open then.
        const target: EventTarget | null = event.target;
        if (event.defaultPrevented || (target instanceof Element && target.closest('[popover]') != undefined)) {
            return;
        }
        if (this.taskDirty()) {
            await this.closeTask();
        }
    }

    /**
     * Goes to the board once the dialog of a task closed, by a button, by escape or as the task was deleted.
     */
    protected async taskClosed(): Promise<void> {
        this.taskDialogOpen = false;
        if (this.taskId() != undefined) {
            await this.router.navigate(this.getProjectLink(this.projectId()));
        }
    }

    /**
     * Gets the key of a card.
     * @param card - The card.
     * @returns The id of its task.
     */
    protected readonly getCardKey: (card: TaskCardView) => string = card => card.id;

    /**
     * Gets what a card is called.
     * @param card - The card.
     * @returns The title of its task.
     */
    protected readonly getCardTitle: (card: TaskCardView) => string = card => card.title;

    /**
     * Moves a task where the user put it on the board, right away, and then in one request. A move the api refuses
     * goes to the error handler, and the board loads again and says so.
     * @param move - The move of the board.
     */
    protected async move(move: BoardMove<TaskCardView>): Promise<void> {
        const afterTaskId: string | undefined = move.after?.id;
        this.announcement.set('');
        this.boardService.update(board => ProjectBoardUtilities.moveTask(board, move.item.id, move.to, afterTaskId));
        try {
            // without a task before it, it goes first
            const task: TaskModel = await this.projectsService.moveTask(move.item.id, { columnId: move.to, afterTaskId });
            this.boardService.update(board => ProjectBoardUtilities.applyTask(board, task));
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the drop.
            this.errorHandler.handleError(error);
            await this.boardService.reload();
            this.announcement.set(this.labels.moveFailed);
        }
    }

    /**
     * Sets the title of the task to add to a column.
     * @param columnId - The id of the column.
     * @param title - The title.
     */
    protected setNewTaskTitle(columnId: string, title: string): void {
        this.newTaskTitles.update(titles => ({ ...titles, [columnId]: title }));
    }

    /**
     * Adds a task at the end of a column.
     * @param columnId - The id of the column.
     */
    protected async addTask(columnId: string): Promise<void> {
        const title: string = (this.newTaskTitles()[columnId] ?? '').trim();
        await this.change(async projectId => {
            const task: TaskModel = await this.projectsService.createTask(projectId, { columnId, title });
            this.boardService.update(board => ProjectBoardUtilities.applyTask(board, task));
            this.setNewTaskTitle(columnId, '');
            return this.labels.taskAdded(task.title);
        });
    }

    /**
     * Opens the dialog that adds a column at the end of the board, and says that it was added. A refusal of the api goes
     * to the ErrorHandler, and the dialog stays open with what the user entered.
     */
    protected async openAddColumn(): Promise<void> {
        this.announcement.set('');
        const column: ProjectColumn | undefined = await this.entityDialogService.create(this.columnService, {
            title: this.labels.addColumn,
            saveLabel: this.labels.addColumn,
            // a name and a checkbox, which need no room of a form whose fields sit side by side
            size: 'md',
            scope: { projectId: this.projectId() },
            injector: this.injector
        });
        if (column != undefined) {
            this.applyColumn(column);
            this.announcement.set(this.labels.columnAdded(column.name));
        }
    }

    /**
     * Opens the dialog that renames a column.
     * @param column - The column.
     */
    protected async openRename(column: ProjectColumnModel): Promise<void> {
        const renamed: ProjectColumn | undefined = await this.entityDialogService.edit(this.columnService, column, {
            title: this.labels.renameColumn,
            size: 'md',
            injector: this.injector
        });
        if (renamed != undefined) {
            this.applyColumn(renamed);
        }
    }

    /**
     * Makes the tasks of a column done, or not done.
     * @param column - The column.
     */
    protected async toggleDone(column: ProjectColumnModel): Promise<void> {
        await this.change(async () => {
            this.applyColumn(await this.projectsService.updateColumn(column.id, { isDone: !column.isDone }));
            return '';
        });
    }

    /**
     * Moves a column one place back or forward.
     * @param index - Its index on the board.
     * @param step - -1 to move it back, 1 to move it forward.
     */
    protected async moveColumn(index: number, step: -1 | 1): Promise<void> {
        const columns: ProjectColumnModel[] = this.board()?.columns ?? [];
        const column: ProjectColumnModel | undefined = columns[index];
        if (column == undefined) {
            return;
        }
        // back goes after the column two before it, or first; forward after the one after it
        const after: ProjectColumnModel | undefined = step === -1 ? columns[index - 2] : columns[index + 1];
        await this.change(async () => {
            this.applyColumn(await this.projectsService.moveColumn(column.id, { afterColumnId: after?.id }));
            return '';
        });
    }

    /**
     * Deletes a column that holds no task.
     * @param column - The column.
     */
    protected async deleteColumn(column: ProjectColumnModel): Promise<void> {
        await this.change(async projectId => {
            await this.projectsService.deleteColumn(column.id);
            this.boardService.update(board => {
                return ProjectBoardUtilities.applyMessage(board, { type: 'column-deleted', projectId, columnId: column.id });
            });
            return '';
        });
    }

    // a change of the board: what the api refuses goes to the error handler, what it does is announced
    private async change(send: (projectId: string) => Promise<string>): Promise<void> {
        this.announcement.set('');
        try {
            this.announcement.set(await send(this.projectId()));
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
    }

    private applyColumn(column: ProjectColumnModel): void {
        this.boardService.update(board => {
            return ProjectBoardUtilities.applyMessage(board, { type: 'column-updated', projectId: board.project.id, column });
        });
    }

    private toCard(board: ProjectBoardModel, task: TaskModel, done: boolean, today: string): TaskCardView {
        const names: string[] = task.assigneeIds.map(id => this.findUserName(board.users, id));
        const parent: TaskModel | undefined = board.tasks.find(candidate => candidate.id === task.parentTaskId);
        const dueOn: string | undefined = task.dueOn == undefined ? undefined : ProjectDayUtilities.getDayOf(task.dueOn);
        return {
            id: task.id,
            title: task.title,
            link: this.getTaskLink(task),
            due: dueOn == undefined ? undefined : this.labels.due(this.formatDay(dueOn)),
            dueOn,
            // days as text, which compare as the days they are
            overdue: !done && dueOn != undefined && dueOn < today,
            assignees: names.length ? this.labels.assignedTo(new Intl.ListFormat(this.locale).format(names)) : undefined,
            labels: board.labels
                .filter(label => task.labelIds.includes(label.id))
                .map(label => ({ id: label.id, name: label.name, color: ProjectLabelColorUtilities.findBadgeColor(label.color) })),
            partOf: parent == undefined ? undefined : this.labels.partOf(parent.title)
        };
    }
}