import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { PROJECTS_CONFIG, ProjectBoardLabels } from '@service-soft/ngx-projects/api';
import { ProjectColumnModel, ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

/**
 * A column of the board of a project as the ProjectColumnService creates and renames it, like in the dialogs of the
 * board: its name, and whether its tasks are done, which only a new column is given in its form, as the menu of a
 * column switches it. Its texts are the ones of provideProjectsConfig.
 */
export class ProjectColumn implements ProjectColumnModel {
    /**
     * The id of the column.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * Its name.
     */
    @Property.string({
        displayName: () => getLabels().columnName,
        maxLength: ZIBRI_PROJECTS_LIMITS.NAME_MAX_LENGTH,
        defaultWidths: [12, 12, 12]
    })
    name!: string;

    /**
     * Whether a task in it is done.
     */
    @Property.boolean({ displayName: () => getLabels().columnIsDone, omitForUpdate: true, default: false, defaultWidths: [12, 12, 12] })
    isDone!: boolean;

    // what the api answers beside.
    /**
     * The tenant the column belongs to.
     */
    tenantId!: string;

    /**
     * The project whose board it is on.
     */
    projectId!: string;

    /**
     * Where it is on the board, the lowest first.
     */
    position!: number;
}

/**
 * Gets the texts of the board, as a text of the form runs in its injection context.
 * @returns The texts of the board.
 */
function getLabels(): ProjectBoardLabels {
    return inject(PROJECTS_CONFIG).labels.board;
}