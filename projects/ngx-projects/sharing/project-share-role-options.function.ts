import { inject } from '@angular/core';
import { PROJECTS_CONFIG } from '@service-soft/ngx-projects/api';
import { InputOption } from '@service-soft/ui/input';
import { PROJECT_ROLES, ProjectRole } from 'zibri-contract';

/**
 * Gets the roles a project is shared in, named by the texts of provideProjectsConfig, as a field of a form runs in its
 * injection context.
 * @returns The options of the role.
 */
export function getRoleOptions(): InputOption<ProjectRole>[] {
    const roles: Record<ProjectRole, string> = inject(PROJECTS_CONFIG).labels.common.roles;
    return PROJECT_ROLES.map(role => ({ label: roles[role], value: role }));
}