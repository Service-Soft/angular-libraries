import { InjectionToken } from '@angular/core';

import { AnalyticsConfig } from './analytics-config.model';

/**
 * Where the AnalyticsService sends the page views and events. Set it with provideAnalytics.
 */
export const ANALYTICS_CONFIG: InjectionToken<AnalyticsConfig> = new InjectionToken<AnalyticsConfig>('ANALYTICS_CONFIG', {
    providedIn: 'root',
    factory: () => {
        throw new Error('The AnalyticsService needs the url of the analytics of your api. '
            + 'Add provideAnalytics({ url }) to the providers of your app.');
    }
});