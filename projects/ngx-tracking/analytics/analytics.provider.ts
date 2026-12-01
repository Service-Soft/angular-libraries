import { EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';

import { AnalyticsConfig } from './analytics-config.model';
import { ANALYTICS_CONFIG } from './analytics-config.provider';
import { AnalyticsService } from './analytics.service';

/**
 * Counts the page views of every visitor with the analytics of your api, from the first navigation on. Provide it in
 * the application config. To also link the visits of a visitor who consents, list the AnalyticsService in the
 * trackings of provideTrackingConsent.
 * @param config - The url of the analytics of your api.
 * @returns The providers for the analytics.
 */
export function provideAnalytics(config: AnalyticsConfig): EnvironmentProviders {
    return makeEnvironmentProviders([
        { provide: ANALYTICS_CONFIG, useValue: config },
        // created when the app starts, before the router navigates for the first time, so the entry of the visit is
        // counted. Not left to provideTrackingConsent: page views need no consent, so an app may not list it there.
        provideAppInitializer(() => {
            inject(AnalyticsService);
        })
    ]);
}