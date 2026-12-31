import { booleanAttribute, Component, computed, inject, input, InputSignal, InputSignalWithTransform, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { ProjectDayUtilities, ProjectsAlertsComponent, ProjectsTreeLabels, ProjectsViewDirective } from '@service-soft/ngx-projects/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent } from '@service-soft/ui/heading';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { TabComponent, TabsComponent } from '@service-soft/ui/tabs';
import { ProjectWithSummaryModel } from 'zibri-contract';

import { ProjectActionsService } from './project-actions.service';
import { ProjectCardUtilities } from './project-card.utilities';
import { ProjectNode } from './project-node.model';
import { ProjectSectionView } from './project-section-view.model';
import { ProjectSectionsComponent } from './project-sections.component';
import { ProjectSubProjectsComponent } from './project-sub-projects.component';
import { ProjectTreeUtilities } from './project-tree.utilities';
import { ProjectService } from './project.service';
import { ProjectsEmptyView } from './projects-empty-view.model';
import { SubProjectsView } from './sub-projects-view.model';

/**
 * The projects of the api of provideProjectsConfig as cards: `<ngx-projects canWrite canManage />`. The projects at the
 * top without any below them come first, then a section for each other one at the top, with a card for each project
 * directly below it. A card links to the board of its project and shows its description, what is open on it and the
 * projects below it, and who it is shared with, with the projects directly below it as rows. Deeper projects show on
 * the page of the project above them, see `parentId`. The search keeps the cards whose project, or a project below it,
 * has a name containing it, and a tab shows the archived projects. With `canWrite` a button next to the heading opens a
 * dialog that creates a project, at the top or below another, which each section and the menu of a project open as
 * well, and with `canManage` the menu of a project archives it or brings it back.
 * With `parentId`, like `<ngx-projects [parentId]="projectId" />` on a page of a project, the view is the page of the
 * projects directly below it, as cards, headed by `subProjects` of the labels, and with `canWrite` a button next to
 * the heading creates one below it. Below an archived project its archived ones show.
 */
@Component({
    selector: 'ngx-projects',
    templateUrl: './projects.component.html',
    imports: [
        ButtonComponent,
        EmptyStateComponent,
        HeadingComponent,
        InputStringComponent,
        LoadingDirective,
        ProjectSectionsComponent,
        ProjectSubProjectsComponent,
        ProjectsAlertsComponent,
        TabComponent,
        TabsComponent
    ],
    // the services of the entities here rather than in the root, so they read with the ProjectsService of where it is used.
    providers: [ProjectActionsService, ProjectService],
    host: { class: 'block' }
})
export class ProjectsComponent extends ProjectsViewDirective {
    /**
     * The id of a project to show only the projects directly below of, or undefined for every project.
     */
    readonly parentId: InputSignal<string | undefined> = input<string>();

    /**
     * Whether the user creates projects, like with `projects.write`. The default comes from provideProjectsConfig.
     */
    readonly canWrite: InputSignalWithTransform<boolean, unknown> = input(this.config.canWrite, {
        transform: (value: unknown) => value === undefined ? this.config.canWrite : booleanAttribute(value)
    });

    /**
     * Whether the user archives projects and brings them back, like with `projects.manage`. The default comes from
     * provideProjectsConfig.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManage, {
        transform: (value: unknown) => value === undefined ? this.config.canManage : booleanAttribute(value)
    });

    /**
     * The texts of the projects.
     */
    protected readonly labels: ProjectsTreeLabels = this.config.labels.projects;

    /**
     * What the projects do with a project, which the view announces.
     */
    protected readonly actions: ProjectActionsService = inject(ProjectActionsService);

    /**
     * What the projects are searched for.
     */
    protected readonly search: WritableSignal<string> = signal('');

    // the archived projects load with the active ones, so the tab of the archived ones shows them right away
    private readonly projects: ResourceRef<ProjectWithSummaryModel[] | undefined> = resource({
        params: () => ({ revision: this.projectsService.revision() }),
        loader: async () => await this.projectsService.resolveAllProjects(true)
    });

    /**
     * Whether the projects are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.projects.isLoading());

    /**
     * Whether the projects couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.projects.error() != undefined);

    private readonly allProjects: Signal<ProjectWithSummaryModel[]> = computed(() => {
        return this.projects.hasValue() ? this.projects.value() ?? [] : [];
    });

    private readonly activeTree: Signal<ProjectNode[]> = computed(() => {
        return this.buildTree(this.allProjects().filter(project => project.archivedAt == undefined));
    });

    private readonly archivedTree: Signal<ProjectNode[]> = computed(() => {
        return this.buildTree(this.allProjects().filter(project => project.archivedAt != undefined));
    });

    /**
     * The sections of the active projects that match the search.
     */
    protected readonly activeSections: Signal<ProjectSectionView[]> = computed(() => {
        return ProjectCardUtilities.buildSections(this.activeTree(), this.search(), ProjectDayUtilities.getToday());
    });

    /**
     * The sections of the archived projects that match the search.
     */
    protected readonly archivedSections: Signal<ProjectSectionView[]> = computed(() => {
        return ProjectCardUtilities.buildSections(this.archivedTree(), this.search(), ProjectDayUtilities.getToday());
    });

    /**
     * What the tab of the active projects says while it shows none, or undefined while it shows some or they load.
     */
    protected readonly activeEmpty: Signal<ProjectsEmptyView | undefined> = computed(() => {
        return this.resolveEmpty(this.activeTree(), this.activeSections(), this.labels.noProjects);
    });

    /**
     * What the tab of the archived projects says while it shows none, or undefined while it shows some or they load.
     */
    protected readonly archivedEmpty: Signal<ProjectsEmptyView | undefined> = computed(() => {
        return this.resolveEmpty(this.archivedTree(), this.archivedSections(), this.labels.noArchivedProjects);
    });

    /**
     * With `parentId`, the project with the cards of the projects directly below it, or undefined while it isn't
     * loaded. Its projects below are in the tree of the archived ones where it is archived itself.
     */
    protected readonly subProjects: Signal<SubProjectsView | undefined> = computed(() => {
        const parentId: string | undefined = this.parentId();
        const node: ProjectNode | undefined = parentId == undefined
            ? undefined
            : ProjectTreeUtilities.findNode(this.activeTree(), parentId) ?? ProjectTreeUtilities.findNode(this.archivedTree(), parentId);
        return node == undefined
            ? undefined
            : { parent: node.project, cards: ProjectCardUtilities.buildCards(node, ProjectDayUtilities.getToday()) };
    });

    // the search is left to the cards, which keep a whole section whose project matches it
    private buildTree(projects: ProjectWithSummaryModel[]): ProjectNode[] {
        return ProjectTreeUtilities.buildTree(projects, '', id => this.getProjectLink(id));
    }

    // nothing is said while the projects load or couldn't, which the loading and the alerts tell
    private resolveEmpty(tree: ProjectNode[], sections: ProjectSectionView[], noneTitle: string): ProjectsEmptyView | undefined {
        if (!this.projects.hasValue() || sections.length) {
            return undefined;
        }
        return tree.length ? { title: this.labels.noMatches, variant: 'no-results' } : { title: noneTitle, variant: 'empty' };
    }
}