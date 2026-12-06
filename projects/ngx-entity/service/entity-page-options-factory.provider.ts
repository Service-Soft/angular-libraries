import { inject, InjectionToken } from '@angular/core';

import { EntityPageOptions } from './entity-page-options.model';
import { ENTITY_PAGE_OPTIONS } from './entity-page-options.provider';

/**
 * Makes what the page that edits an entity offers the user, each time the page opens, in its injection context, like
 * the pages that EntityRouteUtilities resolves with a function of the options. What it makes can depend on what changes
 * while the app runs, like the permissions of the user who logged in. By default it is ENTITY_PAGE_OPTIONS.
 */
// the providers of a route are made once, when it is first opened, and kept for as long as the app runs: options made
// there would keep the permissions of the user who opened it first.
export const ENTITY_PAGE_OPTIONS_FACTORY: InjectionToken<() => EntityPageOptions<object>>
    = new InjectionToken<() => EntityPageOptions<object>>(
        'ENTITY_PAGE_OPTIONS_FACTORY',
        { providedIn: 'root', factory: () => () => inject(ENTITY_PAGE_OPTIONS) }
    );