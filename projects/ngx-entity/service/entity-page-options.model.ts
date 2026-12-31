import { EntityAction, EntityCondition } from '@service-soft/ngx-entity/entity';

/**
 * What the page that edits an entity offers the user: what they may do with it, for every entity or a function of it,
 * like `task => task.createdBy === user.id`, and its heading.
 */
export type EntityPageOptions<T> = {
    /**
     * Whether they may change it. When they may not, it opens read-only.
     */
    canUpdate: EntityCondition<T>,
    /**
     * Whether they may delete it, after being asked.
     */
    canDelete: EntityCondition<T>,
    /**
     * What else they can do with it, as items of the menu at the heading of the editor, like sending an invoice.
     */
    actions: EntityAction<T>[],
    /**
     * The heading of the page and the title of its tab from the entity, like `task => task.title`, once it is loaded.
     * Undefined for the title of the route.
     */
    editTitle: ((entity: T) => string) | undefined,
    /**
     * What a new entity is created below, for resolveCollectionUrl of the service, from the params of the route and the
     * routes above it, like `params => ({ projectId: params['projectId'] })`. Undefined for none.
     */
    scope: ((params: Record<string, string>) => unknown) | undefined
};