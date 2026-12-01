import { Component, computed, effect, inject, input, InputSignal, Signal, signal, untracked, viewChild, WritableSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { faEllipsisVertical } from '@fortawesome/free-solid-svg-icons/faEllipsisVertical';
import { ProjectBoardLabels, ProjectBoardService, ProjectBoardUtilities, ProjectDayUtilities, ProjectLabelColorUtilities, ProjectRoleUtilities, ProjectsViewDirective } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { BoardColumn, BoardComponent, BoardMove } from '@service-soft/ui/board';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DialogComponent } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent } from '@service-soft/ui/heading';
import { IconComponent } from '@service-soft/ui/icon';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LinkComponent } from '@service-soft/ui/link';
import { LoadingDirective } from '@service-soft/ui/loading';
import { MenuComponent, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';
import { ProjectBoardModel, ProjectColumnModel, TaskModel, ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

import { TaskCardView } from './task-card-view.model';

/**
 * The board of a project of the api of provideProjectsConfig: `<ngx-project-board [projectId]="id" />`.
 * Its columns with the tasks as cards: each with its title, which links to the details of the task, its due date, the
 * names of whom it is assigned to and its labels. An editor of a project that isn't archived, by the role the api
 * answers with the board, moves the tasks by pointer, by keyboard or by the menu of a card, each a single request, and
 * adds, renames, moves, marks as done and deletes columns and adds tasks; anybody else reads. The board follows the changes of others live while
 * `liveUpdates` of the config is on.
 */
@Component({
    selector: 'ngx-project-board',
    templateUrl: './project-board.component.html',
    imports: [
        BadgeComponent,
        BoardComponent,
        ButtonComponent,
        CalloutComponent,
        DialogComponent,
        EmptyStateComponent,
        FormComponent,
        HeadingComponent,
        IconComponent,
        InputBooleanComponent,
        InputStringComponent,
        LinkComponent,
        LoadingDirective,
        MenuComponent,
        MenuItemComponent,
        MenuTriggerDirective,
        RouterLink
    ],
    providers: [ProjectBoardService],
    host: { class: 'block' }
})
export class ProjectBoardComponent extends ProjectsViewDirective {
    /**
     * The id of the project, like from the route with withComponentInputBinding.
     */
    readonly projectId: InputSignal<string> = input.required<string>();

    /**
     * The board of the project, kept up to date.
     */
    protected readonly boardService: ProjectBoardService = inject(ProjectBoardService);

    /**
     * The texts of the board.
     */
    protected readonly labels: ProjectBoardLabels = this.config.labels.board;

    /**
     * The icon of the menu of a column.
     */
    protected readonly menuIcon: typeof faEllipsisVertical = faEllipsisVertical;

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
    protected readonly editable: Signal<boolean> = computed(() => ProjectRoleUtilities.mayEdit(this.board()?.access.role, this.board()?.project));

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
     * The name of the column to add.
     */
    protected readonly newColumnName: WritableSignal<string> = signal('');

    /**
     * Whether the tasks of the column to add are done.
     */
    protected readonly newColumnIsDone: WritableSignal<boolean> = signal(false);

    /**
     * The new name of the column being renamed.
     */
    protected readonly renameValue: WritableSignal<string> = signal('');

    /**
     * Why the api refused the last change, its paragraphs one per line, or undefined.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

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

    private readonly renameDialog: Signal<DialogComponent> = viewChild.required<DialogComponent>('renameDialog');

    private renamedColumn: ProjectColumnModel | undefined;

    constructor() {
        super();
        effect(() => {
            const projectId: string = this.projectId();
            untracked(() => void this.boardService.open(projectId));
        });
    }

    /**
     * Moves a task where the user put it on the board, right away, and then in one request. A move the api refuses
     * says so, and the board loads again.
     * @param move - The move of the board.
     */
    protected async move(move: BoardMove<TaskCardView>): Promise<void> {
        const afterTaskId: string | undefined = move.after?.id;
        this.error.set(undefined);
        this.boardService.update(board => ProjectBoardUtilities.moveTask(board, move.item.id, move.to, afterTaskId));
        try {
            const task: TaskModel = await this.projectsService.moveTask(move.item.id, { columnId: move.to, afterTaskId: afterTaskId ?? null });
            this.boardService.update(board => ProjectBoardUtilities.applyTask(board, task));
        }
        catch (error) {
            this.error.set(`${this.labels.moveFailed}\n${this.resolveErrorMessage(error)}`);
            await this.boardService.reload();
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
     * Adds a column at the end of the board.
     */
    protected async addColumn(): Promise<void> {
        await this.change(async projectId => {
            const column: ProjectColumnModel = await this.projectsService.createColumn(projectId, {
                name: this.newColumnName().trim(),
                isDone: this.newColumnIsDone()
            });
            this.applyColumn(column);
            this.newColumnName.set('');
            this.newColumnIsDone.set(false);
            return this.labels.columnAdded(column.name);
        });
    }

    /**
     * Opens the dialog that renames a column.
     * @param column - The column.
     */
    protected openRename(column: ProjectColumnModel): void {
        this.renamedColumn = column;
        this.renameValue.set(column.name);
        this.renameDialog().open();
    }

    /**
     * Renames the column of the dialog, and closes it.
     */
    protected async rename(): Promise<void> {
        const column: ProjectColumnModel | undefined = this.renamedColumn;
        this.renameDialog().close();
        if (column == undefined) {
            return;
        }
        await this.change(async () => {
            this.applyColumn(await this.projectsService.updateColumn(column.id, { name: this.renameValue().trim() }));
            return '';
        });
    }

    /**
     * Closes the dialog that renames a column without renaming it.
     */
    protected closeRename(): void {
        this.renameDialog().close();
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
            this.applyColumn(await this.projectsService.moveColumn(column.id, { afterColumnId: after?.id ?? null }));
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
            this.boardService.update(board => ProjectBoardUtilities.applyMessage(board, { type: 'column-deleted', projectId, columnId: column.id }));
            return '';
        });
    }

    // a change of the board: what the api refuses shows its message, what it does is announced
    private async change(send: (projectId: string) => Promise<string>): Promise<void> {
        this.error.set(undefined);
        this.announcement.set('');
        try {
            this.announcement.set(await send(this.projectId()));
        }
        catch (error) {
            this.error.set(this.resolveErrorMessage(error));
        }
    }

    private applyColumn(column: ProjectColumnModel): void {
        this.boardService.update(board => ProjectBoardUtilities.applyMessage(board, { type: 'column-updated', projectId: board.project.id, column }));
    }

    private toCard(board: ProjectBoardModel, task: TaskModel, done: boolean, today: string): TaskCardView {
        const names: string[] = task.assigneeIds.map(id => this.findUserName(board.users, id));
        const parent: TaskModel | undefined = board.tasks.find(candidate => candidate.id === task.parentTaskId);
        const dueOn: string | undefined = task.dueOn == undefined ? undefined : ProjectDayUtilities.getDayOf(task.dueOn);
        return {
            id: task.id,
            title: task.title,
            link: this.getTaskLink(task.id),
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
