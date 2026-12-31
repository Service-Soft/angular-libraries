import { InjectionToken } from '@angular/core';

import { EntityPageOptions } from './entity-page-options.model';

/**
 * What the page that edits an entity offers the user, like the pages that EntityRouteUtilities resolves, which get it
 * from the providers of their routes. By default they may change an entity, but not delete it.
 */
export const ENTITY_PAGE_OPTIONS: InjectionToken<EntityPageOptions<object>> = new InjectionToken<EntityPageOptions<object>>(
    'ENTITY_PAGE_OPTIONS',
    { providedIn: 'root', factory: () => ({ canUpdate: true, canDelete: false, actions: [], editTitle: undefined, scope: undefined }) }
);