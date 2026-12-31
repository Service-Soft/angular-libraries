import { inject, Injectable } from '@angular/core';
import { EntityService } from '@service-soft/ngx-entity/service';
import { ProjectsService } from '@service-soft/ngx-projects/api';
import { FilterConfig, OrderConfig, ProjectRole, ProjectShareModel } from 'zibri-contract';

import { ProjectShareScope } from './project-share-scope.model';
import { ProjectShareWithMember } from './project-share-with-member.entity';

/**
 * Shares the projects of the api of provideProjectsConfig with a member of the tenant for ngx-entity, like the dialog of
 * the sharing does, through the ProjectsService: the project of its scope, `{ projectId }`.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class ProjectShareWithMemberService
    extends EntityService<
        ProjectShareWithMember,
        FilterConfig<ProjectShareWithMember>,
        OrderConfig<ProjectShareWithMember>,
        ProjectShareScope
    > {
    private readonly projectsService: ProjectsService = inject(ProjectsService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof ProjectShareWithMember = ProjectShareWithMember;

    // the shares are below their project, which the scope names
    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.projectsService.resolveProjectsUrl();

    // with the name of the member it was shared with.
    override async create(values: Partial<ProjectShareWithMember>, scope?: ProjectShareScope): Promise<ProjectShareWithMember> {
        if (scope == undefined || values.memberId == undefined) {
            throw new Error('A project is shared with a member below it: give { projectId } as the scope, and the member.');
        }
        const role: ProjectRole = values.role ?? 'viewer';
        const share: ProjectShareModel = await this.projectsService.shareWithMember(scope.projectId, values.memberId, role);
        return { memberId: values.memberId, role, sharedWith: share.user.name };
    }
}