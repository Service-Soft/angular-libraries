import { inject, Injectable } from '@angular/core';
import { EntityService } from '@service-soft/ngx-entity/service';
import { ProjectsService } from '@service-soft/ngx-projects/api';
import { ProjectModel } from 'zibri-contract';

import { Project } from './project.entity';

/**
 * Creates the projects of the api of provideProjectsConfig for ngx-entity, like the dialog the tree opens with
 * `canWrite`, through the ProjectsService, which counts the change, so the views of the projects load again.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class ProjectService extends EntityService<Project> {
    private readonly projectsService: ProjectsService = inject(ProjectsService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof Project = Project;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.projectsService.resolveProjectsUrl();

    // without a project above it, it is created at the top.
    override async create(values: Partial<Project>): Promise<Project> {
        const project: ProjectModel = await this.projectsService.createProject({
            name: values.name?.trim() ?? '',
            parentId: values.parentId
        });
        return { id: project.id, name: project.name, parentId: project.parentId ?? undefined };
    }
}