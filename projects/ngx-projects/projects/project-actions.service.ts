import { ErrorHandler, inject, Injectable, Injector, signal, WritableSignal } from '@angular/core';
import { EntityDialogService } from '@service-soft/ngx-entity/dialog';
import { PROJECTS_CONFIG, ProjectsService, ProjectsTreeLabels } from '@service-soft/ngx-projects/api';
import { ProjectModel } from 'zibri-contract';

import { Project } from './project.entity';
import { ProjectService } from './project.service';

/**
 * What the projects do with a project, for the sections and cards inside them: creating one, archiving one and bringing
 * it back. Provided by the projects, which announce what it last did.
 */
@Injectable()
export class ProjectActionsService {
    private readonly labels: ProjectsTreeLabels = inject(PROJECTS_CONFIG).labels.projects;

    private readonly entityDialogService: EntityDialogService = inject(EntityDialogService);

    // the forms of the dialogs inject from it, so they find what is provided here and on the route.
    private readonly injector: Injector = inject(Injector);

    private readonly projectService: ProjectService = inject(ProjectService);

    private readonly projectsService: ProjectsService = inject(ProjectsService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * What was last done, for screen readers.
     */
    readonly announcement: WritableSignal<string> = signal('');

    /**
     * Opens the dialog that creates a project, below the parent, or at the top without one. The projects load again
     * once it is created.
     * @param parent - The project to create it below.
     */
    async create(parent?: ProjectModel): Promise<void> {
        this.announcement.set('');
        const project: Project | undefined = await this.entityDialogService.create(this.projectService, {
            title: this.labels.create,
            saveLabel: this.labels.create,
            values: { parentId: parent?.id },
            injector: this.injector
        });
        if (project != undefined) {
            this.announcement.set(this.labels.created(project.name));
        }
    }

    /**
     * Archives a project and the projects below it.
     * @param project - The project.
     */
    async archive(project: ProjectModel): Promise<void> {
        await this.change(async () => {
            await this.projectsService.archiveProject(project.id);
            // an archived project shows only with the archived ones
            return this.labels.archivedProject(project.name);
        });
    }

    /**
     * Brings an archived project back.
     * @param project - The project.
     */
    async unarchive(project: ProjectModel): Promise<void> {
        await this.change(async () => {
            await this.projectsService.unarchiveProject(project.id);
            return this.labels.unarchivedProject(project.name);
        });
    }

    // a change of the projects: what the api refuses goes to the error handler, what it does is announced, and the
    // projects load again through the revision of the service
    private async change(send: () => Promise<string>): Promise<void> {
        this.announcement.set('');
        try {
            this.announcement.set(await send());
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
    }
}