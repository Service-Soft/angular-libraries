import { inject, InjectionToken, Provider } from '@angular/core';

import { ChangeSetsFieldConfig } from './change-sets-field-config.model';

/**
 * The texts of the field of the change sets when nothing changes them. They are $localize, which an app translates like
 * its own texts, and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultChangeSetsFieldConfig(): ChangeSetsFieldConfig {
    return {
        createFirstLabel: $localize`:@@ngx-change-sets.entity-field.createFirstLabel:The changes show here once this is saved.`
    };
}

/**
 * The texts of every field of the change sets below this injector. Change them with provideChangeSetsFieldConfig.
 */
export const CHANGE_SETS_FIELD_CONFIG: InjectionToken<ChangeSetsFieldConfig> = new InjectionToken<ChangeSetsFieldConfig>(
    'CHANGE_SETS_FIELD_CONFIG',
    { providedIn: 'root', factory: () => getDefaultChangeSetsFieldConfig() }
);

/**
 * Changes the texts of the field of the change sets, like to translate them.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for CHANGE_SETS_FIELD_CONFIG.
 */
export function provideChangeSetsFieldConfig(config: Partial<ChangeSetsFieldConfig>): Provider {
    return {
        provide: CHANGE_SETS_FIELD_CONFIG,
        useFactory: (): ChangeSetsFieldConfig => ({
            ...inject(CHANGE_SETS_FIELD_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultChangeSetsFieldConfig(),
            ...config
        })
    };
}