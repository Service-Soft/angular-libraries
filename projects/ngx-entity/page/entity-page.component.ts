import { Component, computed, effect, ErrorHandler, inject, Injector, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { faChevronLeft } from '@fortawesome/free-solid-svg-icons/faChevronLeft';
import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons/faTriangleExclamation';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { ENTITY_FORM_CONFIG, EntityFormConfig } from '@service-soft/ngx-entity/form';
import { ENTITY_PAGE_OPTIONS_FACTORY, ENTITY_SERVICE, EntityAction, EntityPageOptions, EntityService } from '@service-soft/ngx-entity/service';
import { UNSAVED_CHANGES_CONFIG, UnsavedChanges, UnsavedChangesConfig } from '@service-soft/ngx-entity/unsaved-changes';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { SpinnerComponent } from '@service-soft/ui/spinner';

/**
 * The page that creates an entity, at the route `new`, or edits the one of the `id` of its route. It gets the service
 * from the providers of its route, its heading from the title of the route, and goes back to the route above once
 * saved, or with its back button. Its routes come from EntityRouteUtilities.
 */
@Component({
    selector: 'ngx-entity-page',
    templateUrl: './entity-page.component.html',
    imports: [EntityEditorComponent, SpinnerComponent, ButtonComponent, IconComponent],
    host: { class: 'block', '(window:beforeunload)': 'warnBeforeUnload($event)' }
})
export class EntityPageComponent implements UnsavedChanges {
    /**
     * The texts of the page.
     */
    protected readonly labels: EntityFormConfig = inject(ENTITY_FORM_CONFIG);

    /**
     * The icon of the back button.
     */
    protected readonly backIcon: IconDefinition = faChevronLeft;

    /**
     * The icon the back button shows while there are unsaved changes.
     */
    protected readonly unsavedIcon: IconDefinition = faTriangleExclamation;

    private readonly router: Router = inject(Router);

    private readonly route: ActivatedRoute = inject(ActivatedRoute);

    private readonly editor: Signal<EntityEditorComponent<object> | undefined> = viewChild<EntityEditorComponent<object>>('editor');

    /**
     * The service of the entity.
     */
    protected readonly service: EntityService<object> = inject(ENTITY_SERVICE);

    private readonly pageOptions: EntityPageOptions<object> = inject(ENTITY_PAGE_OPTIONS_FACTORY)();

    /**
     * What a new entity is created below, from the params of this route and the routes above it.
     */
    protected readonly scope: unknown = this.pageOptions.scope?.(this.route.snapshot.pathFromRoot.reduce<Record<string, string>>(
        (params, route) => ({ ...params, ...route.params }),
        {}
    ));

    // the id of the entity to edit, none on the page that creates one.
    private readonly id: string | undefined = this.route.snapshot.paramMap.get('id') ?? undefined;

    /**
     * The entity to edit, once it is loaded.
     */
    protected readonly entity: ResourceRef<object | undefined> = resource({
        params: () => this.id,
        loader: async ({ params }) => await this.service.resolveById(params)
    });

    /**
     * Whether the editor shows: right away to create, once the entity is loaded to edit.
     */
    protected readonly ready: Signal<boolean> = computed(() => this.id == undefined || this.entity.hasValue());

    /**
     * Whether the entity to edit is loading, which a spinner shows.
     */
    protected readonly loading: Signal<boolean> = computed(() => this.id != undefined && this.entity.isLoading());

    /**
     * The heading: viewTitle of the config for an entity the user may not change, as the title of the route says it is
     * edited. Else the one the options of the route make of the entity, else the title of the route.
     */
    protected readonly title: Signal<string | undefined> = computed(() => {
        if (this.readonly()) {
            return this.labels.viewTitle;
        }
        // value() throws while the resource holds an error, which the effect below reports once already.
        const entity: object | undefined = this.entity.hasValue() ? this.entity.value() : undefined;
        const editTitle: ((entity: object) => string) | undefined = this.pageOptions.editTitle;
        return entity != undefined && editTitle != undefined ? editTitle(entity) : this.route.snapshot.title;
    });

    private readonly injector: Injector = inject(Injector);

    private readonly unsavedChangesConfig: UnsavedChangesConfig = inject(UNSAVED_CHANGES_CONFIG);

    /**
     * What else the user can do with the entity, from the options of the route.
     */
    protected readonly actions: EntityAction<object>[] = this.pageOptions.actions;

    // set once deleted, so leaving afterwards asks nothing about the changes that are gone with it.
    private readonly deleted: WritableSignal<boolean> = signal(false);

    /**
     * Whether the entity only shows, as the user may not change it.
     */
    protected readonly readonly: Signal<boolean> = computed(() => {
        const entity: object | undefined = this.entity.hasValue() ? this.entity.value() : undefined;
        return entity != undefined && !EntityUtilities.resolveCondition(this.pageOptions.canUpdate, entity, this.injector);
    });

    /**
     * Whether the user may delete the entity.
     */
    protected readonly canDelete: Signal<boolean> = computed(() => {
        const entity: object | undefined = this.entity.hasValue() ? this.entity.value() : undefined;
        return entity != undefined && EntityUtilities.resolveCondition(this.pageOptions.canDelete, entity, this.injector);
    });

    constructor() {
        // an entity that couldn't be loaded goes where every other error goes, like a dialog of ngx-error-handling, and
        // the page goes back, as it has nothing to show.
        const errorHandler: ErrorHandler = inject(ErrorHandler);
        effect(() => {
            const error: Error | undefined = this.entity.error();
            if (error != undefined) {
                errorHandler.handleError(error);
                void this.leave();
            }
        });
        // the title of the tab, once the options of the route made one of the entity, or the entity is read-only.
        const pageTitle: Title = inject(Title);
        effect(() => {
            const title: string | undefined = this.title();
            const madeOfEntity: boolean = this.pageOptions.editTitle != undefined || this.readonly();
            if (madeOfEntity && this.entity.hasValue() && title != undefined) {
                pageTitle.setTitle(title);
            }
        });
    }

    /**
     * Whether the user changed a value they didn't save.
     * @returns True when they did.
     */
    hasUnsavedChanges(): boolean {
        return !this.deleted() && (this.editor()?.hasUnsavedChanges() ?? false);
    }

    /**
     * Goes back to the route above, like the table of the entities. UnsavedChangesGuard asks first, if there are
     * changes.
     */
    protected async leave(): Promise<void> {
        await this.router.navigate(['..'], { relativeTo: this.route });
    }

    /**
     * Deletes the entity after asking, and goes back to the route above once it is deleted.
     * @param entity - The entity.
     */
    protected async delete(entity: object): Promise<void> {
        // loaded when it is first used, like the table does.
        const { EntityDialogService: dialogService } = await import('@service-soft/ngx-entity/dialog');
        if (await this.injector.get(dialogService).delete(this.service, entity)) {
            this.deleted.set(true);
            await this.leave();
        }
    }

    /**
     * Has the browser ask before the page is closed or reloaded while it has changes, unless provideUnsavedChangesConfig
     * says not to ask.
     * @param event - The event the browser fires before it leaves the page.
     */
    protected warnBeforeUnload(event: BeforeUnloadEvent): void {
        if (this.unsavedChangesConfig.ask && this.hasUnsavedChanges()) {
            event.preventDefault();
        }
    }
}