import { InjectionToken } from '@angular/core';

import { EntityRowActionsHost } from './entity-row-actions-host.model';

/**
 * The table the template of the actions of a row is shown in, which ngx-entity-row-actions inject. Internal to the
 * table.
 */
export const ENTITY_ROW_ACTIONS_HOST: InjectionToken<EntityRowActionsHost>
    = new InjectionToken<EntityRowActionsHost>('ENTITY_ROW_ACTIONS_HOST');