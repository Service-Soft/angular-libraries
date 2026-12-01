/**
 * Where the AnalyticsService sends the page views and events.
 */
export type AnalyticsConfig = {
    /**
     * The url of the analytics of your api, like 'https://api.example.com/analytics'. Page views are sent to
     * `<url>/page-views`, events to `<url>/events`, as the AnalyticsPageViewModel and AnalyticsEventModel of
     * zibri-contract.
     */
    url: string
};