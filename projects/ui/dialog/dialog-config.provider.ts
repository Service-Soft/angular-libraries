import { inject, InjectionToken, Provider } from '@angular/core';

import { DialogConfig } from './dialog-config.model';
import { DialogService } from './dialog.service';

/**
 * The values of a dialog when nothing changes them. Its label of the close button is $localize, which an app translates
 * like its own texts, and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultDialogConfig(): DialogConfig {
    return {
        closeOnEscape: true,
        size: 'md',
        fullHeight: false,
        closeButton: false,
        closeLabel: $localize`:@@ui.dialog.closeLabel:Close`
    };
}

/**
 * The values every dialog below this injector uses when its inputs, or the options it is opened with, are not set.
 * Change them with provideDialogConfig.
 */
export const DIALOG_CONFIG: InjectionToken<DialogConfig> = new InjectionToken<DialogConfig>('DIALOG_CONFIG', {
    providedIn: 'root',
    factory: () => getDefaultDialogConfig()
});

/**
 * Changes the values dialogs use when their inputs, or the options they are opened with, are not set.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it: the
 * DialogService injected there opens its dialogs with these values as well.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The providers for DIALOG_CONFIG and the DialogService of that part of the app.
 */
export function provideDialogConfig(config: Partial<DialogConfig>): Provider[] {
    return [
        {
            provide: DIALOG_CONFIG,
            useFactory: (): DialogConfig => ({
                ...inject(DIALOG_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultDialogConfig(),
                ...config
            })
        },
        // the DialogService of the root would only know the config of the root.
        DialogService
    ];
}