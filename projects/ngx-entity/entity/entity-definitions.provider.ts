import { inject, InjectionToken, Provider } from '@angular/core';

import { EntityDefinitionsConfig } from './entity-definitions-config.model';

const DEFAULT_ENTITY_DEFINITIONS_CONFIG: EntityDefinitionsConfig = { callbacks: [], relations: {}, components: {} };

/**
 * What each provideEntityDefinitions of an injector adds, so several of them in the same one add up.
 */
const ENTITY_DEFINITIONS_ADDITIONS: InjectionToken<Partial<EntityDefinitionsConfig>[]> = new InjectionToken<Partial<EntityDefinitionsConfig>[]>(
    'ENTITY_DEFINITIONS_ADDITIONS'
);

/**
 * What the definitions an api serves need from the app below this injector. Change it with provideEntityDefinitions.
 */
export const ENTITY_DEFINITIONS_CONFIG: InjectionToken<EntityDefinitionsConfig> = new InjectionToken<EntityDefinitionsConfig>(
    'ENTITY_DEFINITIONS_CONFIG',
    { providedIn: 'root', factory: () => DEFAULT_ENTITY_DEFINITIONS_CONFIG }
);

/**
 * Gives the definitions an api serves what they need from the app: the callbacks they reference, the entities their
 * relations name and the components their custom fields name, like
 * `provideEntityDefinitions({ callbacks: [TASK_CALLBACKS], relations: { Team: { target: () => Team, service: () => TeamService } } })`.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it. The
 * callbacks, relations and components are added to those of the parent injector, and to those of every other
 * provideEntityDefinitions of the same one, like the one of a library beside the one of the app.
 * @param config - The callbacks, relations and components to add.
 * @returns The providers of ENTITY_DEFINITIONS_CONFIG and of what it adds.
 */
export function provideEntityDefinitions(config: Partial<EntityDefinitionsConfig>): Provider[] {
    return [
        { provide: ENTITY_DEFINITIONS_ADDITIONS, multi: true, useValue: config },
        {
            provide: ENTITY_DEFINITIONS_CONFIG,
            useFactory: (): EntityDefinitionsConfig => {
                const parent: EntityDefinitionsConfig = inject(ENTITY_DEFINITIONS_CONFIG, { skipSelf: true, optional: true })
                    ?? DEFAULT_ENTITY_DEFINITIONS_CONFIG;
                // only the additions of this injector, as the parent has its own
                return inject(ENTITY_DEFINITIONS_ADDITIONS, { self: true }).reduce<EntityDefinitionsConfig>(
                    (res, addition) => ({
                        callbacks: [...res.callbacks, ...addition.callbacks ?? []],
                        relations: { ...res.relations, ...addition.relations },
                        components: { ...res.components, ...addition.components }
                    }),
                    parent
                );
            }
        }
    ];
}