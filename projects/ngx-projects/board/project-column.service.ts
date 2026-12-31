import { inject, Injectable } from '@angular/core';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { ProjectsService } from '@service-soft/ngx-projects/api';
import { FilterConfig, OrderConfig } from 'zibri-contract';

import { ProjectColumnScope } from './project-column-scope.model';
import { ProjectColumn } from './project-column.entity';

/**
 * Creates and renames the columns of the boards of the api of provideProjectsConfig for ngx-entity, like the dialogs of
 * the board do, through the ProjectsService. A new column is created at the end of the board of the project of its
 * scope, `{ projectId }`.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class ProjectColumnService
    extends EntityService<ProjectColumn, FilterConfig<ProjectColumn>, OrderConfig<ProjectColumn>, ProjectColumnScope> {
    private readonly projectsService: ProjectsService = inject(ProjectsService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof ProjectColumn = ProjectColumn;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.projectsService.resolveColumnsUrl();

    // a new column goes at the end of the board.
    override async create(values: Partial<ProjectColumn>, scope?: ProjectColumnScope): Promise<ProjectColumn> {
        if (scope == undefined) {
            throw new Error('A column is created on the board of a project: give { projectId } as the scope.');
        }
        const name: string = values.name?.trim() ?? '';
        return await this.projectsService.createColumn(scope.projectId, { name, isDone: values.isDone ?? false });
    }

    // only what changed, like the name.
    override async update(original: ProjectColumn, current: Partial<ProjectColumn>): Promise<ProjectColumn> {
        const { name, isDone } = EntityUtilities.resolveChanges(this.entity, original, current);
        return await this.projectsService.updateColumn(this.getId(original), { name: name?.trim(), isDone: isDone ?? undefined });
    }
}