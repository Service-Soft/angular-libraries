import { Provider, Type } from '@angular/core';
import { Route, Routes } from '@angular/router';
import { ENTITY_PAGE_OPTIONS, ENTITY_PAGE_OPTIONS_FACTORY, ENTITY_SERVICE, EntityPageOptions, EntityService } from '@service-soft/ngx-entity/service';
import { unsavedChangesGuard } from '@service-soft/ngx-entity/unsaved-changes';

import { EntityRouteOptions, EntityRouteOptionsFactory } from './entity-route-options.model';

/**
 * Builds the routes of the pages that create and edit entities.
 */
export abstract class EntityRouteUtilities {
    /**
     * Resolves the routes of the pages that create an entity, at `new`, and edit one, at `:id`, which an entity table
     * with `edit="page"` navigates to. Put them next to the route of the table:
     * ```ts
     * { path: 'tasks', children: [{ path: '', component: TasksComponent }, ...EntityRouteUtilities.resolveRoutes(TaskService)] }
     * ```
     * The pages are loaded when they are first opened, and ask before the user leaves them with changes they didn't
     * save. `canUpdate` and `canDelete` say what the user may do on the page that edits an entity, like `canDelete` of
     * the table: one that may not be changed shows read-only, and one that may be deleted has a button for it. What
     * depends on what the app injects, like the permissions of the user, comes from a function instead, which runs in
     * the injection context of the page each time it opens, like
     * `() => ({ canUpdate: inject(AuthService).hasPermission('tasks.update') })`, so it has the permissions of the user
     * who is logged in then, and the pages then have no titles of their own.
     * @param service - Your class that extends EntityService.
     * @param options - The titles of the pages, and what the user may do, or a function that makes what the user may do.
     * @returns The routes.
     */
    static resolveRoutes<T extends object>(
        service: Type<EntityService<T>>,
        options: EntityRouteOptions<T> | EntityRouteOptionsFactory<T> = {}
    ): Routes {
        if (typeof options === 'function') {
            const factoryProviders: Provider[] = [
                { provide: ENTITY_SERVICE, useExisting: service },
                { provide: ENTITY_PAGE_OPTIONS_FACTORY, useValue: () => this.resolvePageOptions(options()) }
            ];
            return [this.resolvePageRoute('new', factoryProviders), this.resolvePageRoute(':id', factoryProviders)];
        }
        const editTitle: string | ((entity: T) => string) | undefined = options.editTitle;
        const pageOptions: EntityPageOptions<T> = this.resolvePageOptions({
            ...options,
            editTitle: typeof editTitle === 'function' ? editTitle : undefined
        });
        const providers: Provider[] = [
            { provide: ENTITY_SERVICE, useExisting: service },
            { provide: ENTITY_PAGE_OPTIONS, useValue: pageOptions }
        ];
        return [
            { ...this.resolvePageRoute('new', providers), title: options.createTitle },
            // a title of the entity is set by the page once it is loaded.
            { ...this.resolvePageRoute(':id', providers), title: typeof editTitle === 'string' ? editTitle : undefined }
        ];
    }

    // what the page offers, with the defaults of what the options leave out.
    private static resolvePageOptions<T>(options: Partial<EntityPageOptions<T>>): EntityPageOptions<T> {
        return {
            canUpdate: options.canUpdate ?? true,
            canDelete: options.canDelete ?? false,
            actions: options.actions ?? [],
            editTitle: options.editTitle,
            scope: options.scope
        };
    }

    private static resolvePageRoute(path: string, providers: Provider[]): Route {
        return {
            path,
            providers,
            loadComponent: async () => (await import('@service-soft/ngx-entity/page')).EntityPageComponent,
            canDeactivate: [unsavedChangesGuard]
        };
    }
}