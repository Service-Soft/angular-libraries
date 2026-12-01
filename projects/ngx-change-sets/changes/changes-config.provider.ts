import { inject, InjectionToken, Provider } from '@angular/core';

import { ChangesConfigChanges } from './changes-config-changes.model';
import { ChangesConfig } from './changes-config.model';

/**
 * The values of the changes when nothing changes them. Their texts are $localize, which an app translates like its own,
 * and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultChangesConfig(): ChangesConfig {
    return {
        dateFormat: undefined,
        labels: {
            key: $localize`:@@ngx-change-sets.changes.key:Property`,
            previousValue: $localize`:@@ngx-change-sets.changes.previousValue:Previous value`,
            newValue: $localize`:@@ngx-change-sets.changes.newValue:New value`
        }
    };
}

/**
 * The values every changes component below this injector uses. Change them with provideChangesConfig.
 */
export const CHANGES_CONFIG: InjectionToken<ChangesConfig> = new InjectionToken<ChangesConfig>('CHANGES_CONFIG', {
    providedIn: 'root',
    factory: () => getDefaultChangesConfig()
});

/**
 * Changes the values the changes use, like the labels to translate them. Provide it in the application config for the
 * whole app, or in a component or route for only that part of it. Values you leave out are taken from the parent
 * injector, including single labels. The changes of `<ngx-change-sets>` take theirs from provideChangeSetsConfig.
 * @param config - The values to change.
 * @returns The provider for CHANGES_CONFIG.
 */
export function provideChangesConfig(config: ChangesConfigChanges): Provider {
    return {
        provide: CHANGES_CONFIG,
        useFactory: (): ChangesConfig => {
            const parent: ChangesConfig = inject(CHANGES_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultChangesConfig();
            return { ...parent, ...config, labels: { ...parent.labels, ...config.labels } };
        }
    };
}