import { DestroyRef, inject, Injectable, Signal, signal, WritableSignal } from '@angular/core';
import { Observable, Subject, Subscription } from 'rxjs';
import { ProjectBoardMessageModel, ProjectBoardModel, ProjectUserModel } from 'zibri-contract';

import { ProjectBoardUtilities } from './project-board.utilities';
import { ProjectsConfig } from './projects-config.model';
import { PROJECTS_CONFIG } from './projects-config.provider';
import { ProjectsService } from './projects.service';

/**
 * The board of one project as it is right now, for a view that shows it: loaded from the api, and kept up to date by
 * the live changes of the websocket while `liveUpdates` of the config is on. It subscribes to the board before it
 * loads it, so no change falls between the two, applies every change of the board, and loads the board again when
 * the websocket couldn't send every change it missed. Provide it in the component that shows the board, which then
 * opens the board of its project; it ends the subscription with the component.
 */
@Injectable()
export class ProjectBoardService {
    private readonly projectsService: ProjectsService = inject(ProjectsService);

    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    private readonly boardSignal: WritableSignal<ProjectBoardModel | undefined> = signal(undefined);

    private readonly loadingSignal: WritableSignal<boolean> = signal(false);

    private readonly failedSignal: WritableSignal<boolean> = signal(false);

    private readonly deletedSignal: WritableSignal<boolean> = signal(false);

    private readonly messageSubject: Subject<ProjectBoardMessageModel> = new Subject();

    /**
     * The board, undefined until it loaded.
     */
    readonly board: Signal<ProjectBoardModel | undefined> = this.boardSignal.asReadonly();

    /**
     * Whether the board is loading.
     */
    readonly loading: Signal<boolean> = this.loadingSignal.asReadonly();

    /**
     * Whether the board couldn't be loaded.
     */
    readonly failed: Signal<boolean> = this.failedSignal.asReadonly();

    /**
     * Whether the project was deleted while its board was open.
     */
    readonly deleted: Signal<boolean> = this.deletedSignal.asReadonly();

    /**
     * Every change of the board, once it is applied, like the comments a task view adds to its list.
     */
    readonly messages: Observable<ProjectBoardMessageModel> = this.messageSubject.asObservable();

    private projectId: string | undefined;

    private subscription: Subscription | undefined;

    // the changes that arrive while the board loads, applied to it once it is there
    private pending: ProjectBoardMessageModel[] | undefined;

    // counts the loads, so only the one started last changes the state: one answering late, like of the board open
    // before, would otherwise end the loading of the later one and drop the changes it collects
    private loads: number = 0;

    private resolvingUsers: boolean = false;

    constructor() {
        inject(DestroyRef).onDestroy(() => this.close());
    }

    /**
     * Opens the board of a project, in place of the one open before.
     * @param projectId - The id of the project.
     */
    async open(projectId: string): Promise<void> {
        this.close();
        this.projectId = projectId;
        this.boardSignal.set(undefined);
        this.deletedSignal.set(false);
        if (this.config.liveUpdates) {
            this.subscription = this.projectsService.listenToBoards().subscribe(message => this.receive(message));
            this.subscription.add(this.projectsService.listenToLostChanges().subscribe(() => void this.reload()));
            // the board still shows without its live changes, like while the websocket can't be reached
            await this.projectsService.subscribeToBoard(projectId).catch(() => undefined);
        }
        await this.reload();
    }

    /**
     * Loads the board again, like after a request the api refused, whose change the board showed already.
     */
    async reload(): Promise<void> {
        const projectId: string | undefined = this.projectId;
        if (projectId == undefined) {
            return;
        }
        this.loads += 1;
        const load: number = this.loads;
        this.loadingSignal.set(true);
        this.failedSignal.set(false);
        this.pending = [];
        let board: ProjectBoardModel;
        try {
            board = await this.projectsService.resolveBoard(projectId);
        }
        catch {
            if (load === this.loads) {
                this.failedSignal.set(projectId === this.projectId);
                this.endLoading();
            }
            return;
        }
        if (load !== this.loads) {
            return;
        }
        if (projectId === this.projectId) {
            for (const message of this.pending ?? []) {
                board = ProjectBoardUtilities.applyMessage(board, message);
            }
            this.boardSignal.set(board);
        }
        this.endLoading();
    }

    /**
     * Changes the board right away, like a task the user moved, before the api answered. Reload it when the api refuses
     * the change.
     * @param change - Returns the board with the change.
     */
    update(change: (board: ProjectBoardModel) => ProjectBoardModel): void {
        const board: ProjectBoardModel | undefined = this.boardSignal();
        if (board != undefined) {
            this.boardSignal.set(change(board));
        }
    }

    /**
     * Ends the subscription to the board, which the component does once it is destroyed.
     */
    close(): void {
        this.subscription?.unsubscribe();
        this.subscription = undefined;
        const projectId: string | undefined = this.projectId;
        if (projectId != undefined && this.config.liveUpdates) {
            void this.unsubscribeFromBoard(projectId);
        }
        this.projectId = undefined;
    }

    private async unsubscribeFromBoard(projectId: string): Promise<void> {
        try {
            await this.projectsService.unsubscribeFromBoard(projectId);
        }
        catch {
            // the board is closed either way, and nothing waits for the answer
        }
    }

    private endLoading(): void {
        this.pending = undefined;
        this.loadingSignal.set(false);
    }

    private receive(message: ProjectBoardMessageModel): void {
        if (message.projectId !== this.projectId) {
            return;
        }
        if (message.type === 'project-deleted') {
            this.deletedSignal.set(true);
        }
        if (this.pending != undefined) {
            this.pending.push(message);
        }
        this.update(board => ProjectBoardUtilities.applyMessage(board, message));
        this.messageSubject.next(message);
        if ((message.type === 'task-created' || message.type === 'task-updated') && this.isMissingUsers(message.task.assigneeIds)) {
            void this.resolveUsers();
        }
    }

    // a task assigned to someone the board didn't know yet, whose name the users of the project have
    private isMissingUsers(userIds: string[]): boolean {
        const known: ProjectUserModel[] = this.boardSignal()?.users ?? [];
        return userIds.some(id => !known.some(user => user.id === id));
    }

    private async resolveUsers(): Promise<void> {
        const projectId: string | undefined = this.projectId;
        if (projectId == undefined || this.resolvingUsers) {
            return;
        }
        this.resolvingUsers = true;
        try {
            const users: ProjectUserModel[] = await this.projectsService.resolveProjectUsers(projectId);
            this.update(board => ({ ...board, users }));
        }
        catch {
            // the names stay unknown until the board loads again
        }
        finally {
            this.resolvingUsers = false;
        }
    }
}