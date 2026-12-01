import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { afterNextRender, booleanAttribute, Component, computed, inject, Injector, input, InputSignalWithTransform, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { faEllipsisVertical } from '@fortawesome/free-solid-svg-icons/faEllipsisVertical';
import { ProjectsTreeLabels, ProjectsViewDirective } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent } from '@service-soft/ui/heading';
import { IconComponent } from '@service-soft/ui/icon';
import { InputOption } from '@service-soft/ui/input';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LinkComponent } from '@service-soft/ui/link';
import { LoadingDirective } from '@service-soft/ui/loading';
import { MenuComponent, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';
import { ProjectModel, ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

import { ProjectNode } from './project-node.model';
import { ProjectTreeUtilities } from './project-tree.utilities';

let nextId: number = 0;

/**
 * The projects of the api of provideProjectsConfig as a tree: `<ngx-projects canWrite canManage />`. Each project
 * links to its board, with the projects below it nested inside, and the search keeps the projects whose name contains
 * it with the ones above them. Archived projects show on request. With `canWrite` a form creates a project, at the top
 * or below another, and with `canManage` the menu of a project archives it or brings it back.
 */
@Component({
    selector: 'ngx-projects',
    templateUrl: './projects.component.html',
    imports: [
        BadgeComponent,
        ButtonComponent,
        CalloutComponent,
        EmptyStateComponent,
        FormComponent,
        HeadingComponent,
        IconComponent,
        InputBooleanComponent,
        InputSelectComponent,
        InputStringComponent,
        LinkComponent,
        LoadingDirective,
        MenuComponent,
        MenuItemComponent,
        MenuTriggerDirective,
        NgTemplateOutlet,
        RouterLink
    ],
    host: { class: 'block' }
})
export class ProjectsComponent extends ProjectsViewDirective {
    /**
     * Whether the user creates projects, like with `projects.write`. The default comes from provideProjectsConfig.
     */
    readonly canWrite: InputSignalWithTransform<boolean, unknown> = input(this.config.canWrite, { transform: booleanAttribute });

    /**
     * Whether the user archives projects and brings them back, like with `projects.manage`. The default comes from
     * provideProjectsConfig.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManage, { transform: booleanAttribute });

    /**
     * The texts of the tree.
     */
    protected readonly labels: ProjectsTreeLabels = this.config.labels.projects;

    /**
     * The icon of the menu of a project.
     */
    protected readonly menuIcon: typeof faEllipsisVertical = faEllipsisVertical;

    /**
     * The longest name of a project.
     */
    protected readonly nameMaxLength: number = ZIBRI_PROJECTS_LIMITS.NAME_MAX_LENGTH;

    /**
     * The id of the input of the name, which choosing to add a project below another focuses.
     */
    protected readonly nameInputId: string = `ngx-projects-name-${nextId++}`;

    /**
     * Whether archived projects show as well.
     */
    protected readonly includeArchived: WritableSignal<boolean> = signal(false);

    /**
     * What the projects are searched for.
     */
    protected readonly search: WritableSignal<string> = signal('');

    /**
     * The name of the project to create.
     */
    protected readonly name: WritableSignal<string> = signal('');

    /**
     * The id of the project to create it below, or undefined for the top.
     */
    protected readonly parentId: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Why the api refused the last change, its paragraphs one per line, or undefined.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly projects: ResourceRef<ProjectModel[] | undefined> = resource({
        params: () => ({ includeArchived: this.includeArchived(), revision: this.projectsService.revision() }),
        loader: async ({ params }) => await this.projectsService.resolveAllProjects(params.includeArchived)
    });

    /**
     * Whether the projects are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.projects.isLoading());

    /**
     * Whether the projects couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.projects.error() != undefined);

    private readonly allProjects: Signal<ProjectModel[]> = computed(() => this.projects.hasValue() ? this.projects.value() ?? [] : []);

    /**
     * Whether there is no project at all, and not only none that matches the search.
     */
    protected readonly empty: Signal<boolean> = computed(() => this.projects.hasValue() && !this.allProjects().length);

    /**
     * The tree of the projects that match the search.
     */
    protected readonly tree: Signal<ProjectNode[]> = computed(() => {
        return ProjectTreeUtilities.buildTree(this.allProjects(), this.search(), id => this.getProjectLink(id));
    });

    /**
     * The projects a new one can be created below: those that aren't archived, by their path.
     */
    protected readonly parentOptions: Signal<InputOption<string>[]> = computed(() => {
        const projects: ProjectModel[] = this.allProjects();
        return projects
            .filter(project => project.archivedAt == undefined)
            .map(project => ({ label: ProjectTreeUtilities.getPath(project, projects), value: project.id }))
            .sort((a, b) => a.label.localeCompare(b.label));
    });

    private readonly document: Document = inject(DOCUMENT);

    private readonly injector: Injector = inject(Injector);

    /**
     * Creates the project of the form, and lists it.
     */
    protected async create(): Promise<void> {
        await this.change(async () => {
            const project: ProjectModel = await this.projectsService.createProject({ name: this.name().trim(), parentId: this.parentId() ?? null });
            this.name.set('');
            this.parentId.set(undefined);
            return this.labels.created(project.name);
        });
    }

    /**
     * Sets the form to create a project below another, and moves the focus to its name.
     * @param project - The project to create it below.
     */
    protected addBelow(project: ProjectModel): void {
        this.parentId.set(project.id);
        // the menu gives the focus back to its trigger first, so the name takes it after the next render
        afterNextRender(() => this.document.getElementById(this.nameInputId)?.focus(), { injector: this.injector });
    }

    /**
     * Archives a project and the projects below it.
     * @param project - The project.
     */
    protected async archive(project: ProjectModel): Promise<void> {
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
    protected async unarchive(project: ProjectModel): Promise<void> {
        await this.change(async () => {
            await this.projectsService.unarchiveProject(project.id);
            return this.labels.unarchivedProject(project.name);
        });
    }

    // a change of the projects: what the api refuses shows its message, what it does is announced, and the projects
    // load again through the revision of the service
    private async change(send: () => Promise<string>): Promise<void> {
        this.error.set(undefined);
        this.announcement.set('');
        try {
            this.announcement.set(await send());
        }
        catch (error) {
            this.error.set(this.resolveErrorMessage(error));
        }
    }
}
