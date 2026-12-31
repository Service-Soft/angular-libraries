import { inject, InjectionToken, Provider } from '@angular/core';

import { RatingBadgeConfig } from './rating-badge-config.model';

// the "G" of Google in its own colors, inline so it needs no request and no asset of the consumer.
const GOOGLE_LOGO: string = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
    + '<path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57'
    + 'c2.08-1.92 3.28-4.74 3.28-8.09z"/>'
    + '<path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53'
    + 'H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>'
    + '<path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12'
    + 's.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>'
    + '<path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07'
    + 'l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>'
    + '</svg>'
)}`;

// its texts are $localize, which an app translates like its own texts, or takes the German ones of ui
const DEFAULT_RATING_BADGE_CONFIG: RatingBadgeConfig = {
    logo: { src: GOOGLE_LOGO, alt: 'Google' },
    variant: 'pill',
    compact: false,
    countLabel: count => count === 1
        ? $localize`:@@ui.rating-badge.countLabel.one:1 review`
        : $localize`:@@ui.rating-badge.countLabel.other:${count}:count: reviews`
};

/**
 * The values every rating badge below this injector uses when its inputs are not set.
 * Change them with provideRatingBadgeConfig.
 */
export const RATING_BADGE_CONFIG: InjectionToken<RatingBadgeConfig> = new InjectionToken<RatingBadgeConfig>('RATING_BADGE_CONFIG', {
    providedIn: 'root',
    factory: () => DEFAULT_RATING_BADGE_CONFIG
});

/**
 * Changes the values rating badges use when their inputs are not set and their texts, like the logo of the site the
 * ratings are from.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for RATING_BADGE_CONFIG.
 */
export function provideRatingBadgeConfig(config: Partial<RatingBadgeConfig>): Provider {
    return {
        provide: RATING_BADGE_CONFIG,
        useFactory: (): RatingBadgeConfig => ({
            ...inject(RATING_BADGE_CONFIG, { skipSelf: true, optional: true }) ?? DEFAULT_RATING_BADGE_CONFIG,
            ...config
        })
    };
}