import { inject, InjectionToken, Provider } from '@angular/core';

import { EntityBooleanFieldConfig } from './entity-boolean-field-config.model';

/**
 * The texts of the fields of booleans when nothing changes them. They are $localize, which an app translates like its
 * own texts, and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultEntityBooleanFieldConfig(): EntityBooleanFieldConfig {
    return {
        trueLabel: $localize`:@@ngx-entity.field-boolean.trueLabel:Yes`,
        falseLabel: $localize`:@@ngx-entity.field-boolean.falseLabel:No`
    };
}

/**
 * The texts of every field of a boolean below this injector. Change them with provideEntityBooleanFieldConfig.
 */
export const ENTITY_BOOLEAN_FIELD_CONFIG: InjectionToken<EntityBooleanFieldConfig> = new InjectionToken<EntityBooleanFieldConfig>(
    'ENTITY_BOOLEAN_FIELD_CONFIG',
    { providedIn: 'root', factory: () => getDefaultEntityBooleanFieldConfig() }
);

/**
 * Changes the texts of the fields of booleans, like to translate them.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for ENTITY_BOOLEAN_FIELD_CONFIG.
 */
export function provideEntityBooleanFieldConfig(config: Partial<EntityBooleanFieldConfig>): Provider {
    return {
        provide: ENTITY_BOOLEAN_FIELD_CONFIG,
        useFactory: (): EntityBooleanFieldConfig => ({
            ...inject(ENTITY_BOOLEAN_FIELD_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultEntityBooleanFieldConfig(),
            ...config
        })
    };
}