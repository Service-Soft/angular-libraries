import { inject, Injectable } from '@angular/core';
import { ChangeSetService } from '@service-soft/ngx-change-sets/change-sets';
import { PROJECTS_CONFIG } from '@service-soft/ngx-projects/api';
import { ChangeSet, ProjectUserModel } from 'zibri-contract';

/**
 * The ChangeSetService of the history of a task: it names who made a change by the users of the project of the task,
 * and offers nothing to undo, as the api has no routes for that. The details of a task provide it for themselves.
 */
@Injectable()
export class TaskChangeSetService extends ChangeSetService {
    private readonly systemLabel: string = inject(PROJECTS_CONFIG).labels.task.system;

    // set by the promise of the users below, which takes only the first users it resolves with
    private resolveUsers: ((users: ProjectUserModel[]) => void) | undefined;

    // the history may resolve a name before the users loaded, and waits for them then
    private readonly users: Promise<ProjectUserModel[]> = new Promise(resolve => {
        this.resolveUsers = resolve;
    });

    /**
     * Sets the users whose names the history shows. Only the first call counts.
     * @param users - The users who see the project.
     */
    setUsers(users: ProjectUserModel[]): void {
        this.resolveUsers?.(users);
    }

    /**
     * Resolves the name of who made a change set.
     * @param changeSet - The change set.
     * @returns The name of its user, its id for a user who doesn't see the project anymore, or that the system made it.
     */
    override async resolveCreatedByName(changeSet: ChangeSet): Promise<string> {
        const userId: string | null | undefined = changeSet.createdBy;
        return userId == undefined ? this.systemLabel : (await this.users).find(user => user.id === userId)?.name ?? userId;
    }

    /**
     * Opens nothing: the history shows the names as text.
     */
    override openCreatedBy(): void {
        // the names are no buttons, as canOpenCreatedBy is false
    }
}