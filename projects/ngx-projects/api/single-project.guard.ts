import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ProjectWithSummaryModel } from 'zibri-contract';

import { ProjectsConfig } from './projects-config.model';
import { PROJECTS_CONFIG } from './projects-config.provider';
import { ProjectsService } from './projects.service';

/**
 * Opens the board of the only project a user sees instead of the projects, like a customer who was shared one, when
 * they can't create projects: `{ path: '', canActivate: [singleProjectGuard()], component: ProjectsPageComponent }`.
 * A user who sees several projects, or none, or who creates them, opens the projects as usual.
 * @param canWrite - Whether the user creates projects, read when the route opens. `canWrite` of provideProjectsConfig
 * by default.
 * @returns The guard.
 */
export function singleProjectGuard(canWrite: () => boolean = () => inject(PROJECTS_CONFIG).canWrite): CanActivateFn {
    return async () => {
        // everything injected before the request: the injection context ends with the first await
        if (canWrite()) {
            return true;
        }
        const config: ProjectsConfig = inject(PROJECTS_CONFIG);
        const router: Router = inject(Router);
        const projectsService: ProjectsService = inject(ProjectsService);
        try {
            const projects: ProjectWithSummaryModel[] = await projectsService.resolveAllProjects(false);
            const [only] = projects;
            return projects.length === 1 && only != undefined ? router.createUrlTree([config.projectPath, only.id]) : true;
        }
        catch {
            // the projects open and show that they couldn't be loaded, rather than the route failing without a word
            return true;
        }
    };
}