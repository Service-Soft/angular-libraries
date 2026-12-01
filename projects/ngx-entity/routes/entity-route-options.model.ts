import { EntityPageOptions } from '@service-soft/ngx-entity/service';

/**
 * The titles of the pages of an entity, which are their headings and the titles of their tabs, like 'New task', and
 * what the page that edits one offers the user. By default the headings come from provideEntityFormConfig, and the
 * titles of the tabs stay as they are.
 */
export type EntityRouteOptions<T = object> = Partial<Omit<EntityPageOptions<T>, 'editTitle'>> & {
    /**
     * The title of the page that creates an entity.
     */
    createTitle?: string,
    /**
     * The title of the page that edits an entity, or a function of the entity, like `task => task.title`, which the page
     * sets once it is loaded.
     */
    editTitle?: string | ((entity: T) => string)
};