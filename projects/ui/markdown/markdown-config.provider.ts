import { inject, InjectionToken, Provider } from '@angular/core';

import { MarkdownConfig } from './markdown-config.model';

const DEFAULT_MARKDOWN_CONFIG: MarkdownConfig = {
    breaks: true
};

/**
 * The values every markdown below this injector uses when its inputs are not set. Change them with
 * provideMarkdownConfig.
 */
export const MARKDOWN_CONFIG: InjectionToken<MarkdownConfig> = new InjectionToken<MarkdownConfig>('MARKDOWN_CONFIG', {
    providedIn: 'root',
    factory: () => DEFAULT_MARKDOWN_CONFIG
});

/**
 * Changes the values markdowns use when their inputs are not set.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for MARKDOWN_CONFIG.
 */
export function provideMarkdownConfig(config: Partial<MarkdownConfig>): Provider {
    return {
        provide: MARKDOWN_CONFIG,
        useFactory: (): MarkdownConfig => ({
            ...inject(MARKDOWN_CONFIG, { skipSelf: true, optional: true }) ?? DEFAULT_MARKDOWN_CONFIG,
            ...config
        })
    };
}
