import { inject, Injectable } from '@angular/core';
import { EntityService } from '@service-soft/ngx-entity/service';
import { ProjectsService } from '@service-soft/ngx-projects/api';
import { FilterConfig, OrderConfig, ProjectShareResultModel } from 'zibri-contract';

import { ProjectShareByEmail } from './project-share-by-email.entity';
import { ProjectShareScope } from './project-share-scope.model';

/**
 * Shares the projects of the api of provideProjectsConfig by email for ngx-entity, like the dialog of the sharing does,
 * through the ProjectsService: the project of its scope, `{ projectId }`.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class ProjectShareByEmailService
    extends EntityService<ProjectShareByEmail, FilterConfig<ProjectShareByEmail>, OrderConfig<ProjectShareByEmail>, ProjectShareScope> {
    private readonly projectsService: ProjectsService = inject(ProjectsService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof ProjectShareByEmail = ProjectShareByEmail;

    // the shares are below their project, which the scope names
    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.projectsService.resolveProjectsUrl();

    // with the name of whom it was shared with, unless an invitation was sent.
    override async create(values: Partial<ProjectShareByEmail>, scope?: ProjectShareScope): Promise<ProjectShareByEmail> {
        if (scope == undefined) {
            throw new Error('A project is shared by email below it: give { projectId } as the scope.');
        }
        const share: ProjectShareByEmail = {
            email: values.email?.trim() ?? '',
            name: values.name?.trim() ?? '',
            role: values.role ?? 'viewer',
            withoutPassword: values.withoutPassword ?? false
        };
        const result: ProjectShareResultModel = await this.projectsService.shareByEmail(scope.projectId, share);
        return { ...share, sharedWith: result.share?.user.name };
    }
}