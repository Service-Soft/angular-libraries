import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { PROJECTS_CONFIG, ProjectsService, ProjectsTreeLabels } from '@service-soft/ngx-projects/api';
import { InputOption } from '@service-soft/ui/input';
import { ProjectModel, ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

import { ProjectTreeUtilities } from './project-tree.utilities';

/**
 * A project as the ProjectService creates it, like in the dialog of the tree: its name, and the project it is created
 * below, one that isn't archived, chosen by its path, or none for the top. Its texts are the ones of
 * provideProjectsConfig.
 */
export class Project {
    /**
     * The id of the project.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * Its name.
     */
    @Property.string({ displayName: () => getLabels().name, maxLength: ZIBRI_PROJECTS_LIMITS.NAME_MAX_LENGTH })
    name!: string;

    /**
     * The id of the project it is below, or undefined for one at the top.
     */
    @Property.string({
        displayName: () => getLabels().parent,
        required: false,
        displayStyle: 'dropdown',
        placeholder: () => getLabels().noParent,
        loadOptions: async () => await resolveParentOptions(inject(ProjectsService))
    })
    parentId?: string;
}

/**
 * Gets the texts of the tree, as a text of the form runs in its injection context.
 * @returns The texts of the tree.
 */
function getLabels(): ProjectsTreeLabels {
    return inject(PROJECTS_CONFIG).labels.projects;
}

/**
 * Resolves the projects a new one can be created below: those that aren't archived, by their path.
 * @param projectsService - The service that loads them.
 * @returns The options of the parent.
 */
async function resolveParentOptions(projectsService: ProjectsService): Promise<InputOption<string>[]> {
    const projects: ProjectModel[] = await projectsService.resolveAllProjects(false);
    return projects
        .map(project => ({ label: ProjectTreeUtilities.getPath(project, projects), value: project.id }))
        .sort((a, b) => a.label.localeCompare(b.label));
}