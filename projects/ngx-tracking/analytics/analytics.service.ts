import { DOCUMENT } from '@angular/common';
import { inject, LOCALE_ID, NgZone, Service } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { GdprCategory, TrackingService } from '@service-soft/ngx-tracking/consent';
import { AnalyticsEventModel, AnalyticsPageViewModel, AnalyticsSourceModel } from 'zibri-contract';

import { AnalyticsConfig } from './analytics-config.model';
import { ANALYTICS_CONFIG } from './analytics-config.provider';

// in the sessionStorage, only with consent: the visit, so a reload stays the same visit.
const VISIT_KEY: string = 'ngxTrackingAnalyticsVisit';

// in the localStorage, only with consent: the random id that links the visits of the device.
const VISITOR_KEY: string = 'ngxTrackingAnalyticsVisitor';

/**
 * The fields of the source that come from a `utm_*` parameter of the entry.
 */
type UtmSourceField = Exclude<keyof AnalyticsSourceModel, 'referrer'>;

/**
 * A field of the source and the query parameter of the entry it is taken from.
 */
type UtmParameter = [field: UtmSourceField, parameter: string];

const UTM_PARAMETERS: UtmParameter[] = [
    ['utmSource', 'utm_source'],
    ['utmMedium', 'utm_medium'],
    ['utmCampaign', 'utm_campaign'],
    ['utmTerm', 'utm_term'],
    ['utmContent', 'utm_content']
];

/**
 * A visit, as it is kept in memory and, with consent, in the sessionStorage.
 */
type Visit = Pick<AnalyticsPageViewModel, 'visitId' | 'source'>;

/**
 * Who sends a page view or event: the visit, and with consent the visitor.
 */
type VisitIdentity = Pick<AnalyticsPageViewModel, 'visitId' | 'source' | 'visitorId'>;

/**
 * Counts page views and events with the analytics of your api, set up by provideAnalytics. It sends the
 * AnalyticsPageViewModel and AnalyticsEventModel of zibri-contract.
 *
 * The page views of every visitor are counted, without consent and without storing anything on the device: a random
 * visit id and the source of the visit, the external referrer and the `utm_*` parameters of its entry, live in memory
 * and are sent with every page view and event of the page load. With consent, which the consent dialog asks for when
 * it is listed in the trackings of provideTrackingConsent, the visit is kept in the sessionStorage, so a reload stays
 * the same visit, and a random visitor id in the localStorage links the visits of the device. Both are deleted when
 * the consent is withdrawn or expires. Unchecked in the consent dialog at first.
 */
@Service()
export class AnalyticsService extends TrackingService {
    // prefixed with the library, so it never meets a key of the app, like the one of a CustomTrackingService of its own
    override readonly storageKey: string = 'ngxTrackingAnalytics';

    // storing an id on the device needs a consent, which a checked box the user didn't touch is not.
    override readonly gdprCategory: GdprCategory = GdprCategory.DISABLED_BY_DEFAULT;

    private readonly config: AnalyticsConfig = inject(ANALYTICS_CONFIG);

    private readonly document: Document = inject(DOCUMENT);

    private readonly router: Router = inject(Router);

    private readonly language: string = inject(LOCALE_ID);

    private readonly ngZone: NgZone = inject(NgZone);

    // the visit of this page load, made in the browser only.
    private visit: Visit | undefined;

    // whether the entry of the visit was counted, by this page load or, for a visit continued from the sessionStorage,
    // by an earlier one.
    private entered: boolean = false;

    constructor() {
        super();
        if (!this.isBrowser) {
            return;
        }
        // made when the app starts, before the first navigation, whose redirects may drop the utm parameters of the url.
        this.visit = { visitId: crypto.randomUUID(), source: this.resolveSource() };
        // every page view, also without consent, which is all onNavigationEnd is called for.
        this.router.events.subscribe(event => {
            if (event instanceof NavigationEnd) {
                this.trackPageView(event.urlAfterRedirects);
            }
        });
    }

    /**
     * Forbids linking the visits, and deletes the visit and the visitor id from the device. Page views and events are
     * still counted, without them. Runs when the user withdraws the consent and when it expires.
     */
    override disable(): void {
        super.disable();
        if (this.isBrowser) {
            sessionStorage.removeItem(VISIT_KEY);
            localStorage.removeItem(VISITOR_KEY);
        }
    }

    /**
     * Sends an event of the current page, like a sent contact form, with the visit and, with consent, the visitor. Does
     * nothing on the server.
     * @param name - What happened, like 'contact-form-sent'.
     * @param category - The group of the event, like 'contact'.
     */
    trackEvent(name: string, category?: string): void {
        const identity: VisitIdentity | undefined = this.resolveIdentity();
        if (identity == undefined) {
            return;
        }
        const event: AnalyticsEventModel = {
            ...identity,
            domain: this.document.location.hostname,
            name,
            category,
            path: this.resolvePath(this.router.url),
            language: this.language
        };
        void this.send('events', event);
    }

    /**
     * Does nothing: the page views are counted for every visitor, not only while the tracking is allowed.
     */
    protected override onNavigationEnd(): void {
        // the constructor subscribes to every navigation itself.
    }

    private trackPageView(url: string): void {
        const identity: VisitIdentity | undefined = this.resolveIdentity();
        if (identity == undefined) {
            return;
        }
        const pageView: AnalyticsPageViewModel = {
            ...identity,
            domain: this.document.location.hostname,
            path: this.resolvePath(url),
            language: this.language,
            entry: !this.entered
        };
        this.entered = true;
        void this.send('page-views', pageView);
    }

    // fire and forget, with fetch rather than the HttpClient, which a website would load with its first page only for
    // this. A failed request, like one an ad blocker stopped, is shown in the console by the browser already.
    private async send(endpoint: 'page-views' | 'events', body: AnalyticsPageViewModel | AnalyticsEventModel): Promise<void> {
        try {
            // outside of the zone of an app that has one: a pending request would keep the app from becoming stable.
            await this.ngZone.runOutsideAngular(async () => await fetch(`${this.config.url}/${endpoint}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(body),
                credentials: 'omit',
                // the request survives leaving the page, like by a click on an external link that was tracked.
                keepalive: true
            }));
        }
        catch {
            // nothing for the user to do about it, and nothing the app should fail over.
        }
    }

    // the visit, and with consent the visitor. disable removes what a consent stored, also once it expired, which the
    // ConsentService forbids when the app starts.
    private resolveIdentity(): VisitIdentity | undefined {
        if (this.visit == undefined) {
            return undefined;
        }
        if (!this.enabled()) {
            return this.visit;
        }
        const stored: Visit | undefined = this.findStoredVisit();
        if (stored == undefined) {
            sessionStorage.setItem(VISIT_KEY, JSON.stringify(this.visit));
        }
        else if (stored.visitId !== this.visit.visitId) {
            // a reload of a visit whose entry an earlier page load counted.
            this.visit = stored;
            this.entered = true;
        }
        return { ...this.visit, visitorId: this.resolveVisitorId() };
    }

    private resolveVisitorId(): string {
        const stored: string | null = localStorage.getItem(VISITOR_KEY);
        if (stored != undefined) {
            return stored;
        }
        const visitorId: string = crypto.randomUUID();
        localStorage.setItem(VISITOR_KEY, visitorId);
        return visitorId;
    }

    private findStoredVisit(): Visit | undefined {
        const stored: string | null = sessionStorage.getItem(VISIT_KEY);
        if (stored == undefined) {
            return undefined;
        }
        try {
            return JSON.parse(stored) as Visit;
        }
        catch {
            // stored by something else under the same key: there is no visit to continue.
            return undefined;
        }
    }

    // the external referrer and the utm parameters of the url the visit entered with.
    private resolveSource(): AnalyticsSourceModel {
        const source: AnalyticsSourceModel = {};
        const referrer: string | undefined = this.findExternalReferrer();
        if (referrer != undefined) {
            source.referrer = referrer;
        }
        const parameters: URLSearchParams = new URL(this.document.location.href).searchParams;
        for (const [field, parameter] of UTM_PARAMETERS) {
            const value: string | null = parameters.get(parameter);
            if (value) {
                source[field] = value;
            }
        }
        return source;
    }

    // the host of the page that linked here, without www., unless it is this site, like after a reload.
    private findExternalReferrer(): string | undefined {
        if (!this.document.referrer) {
            return undefined;
        }
        const referrer: string = new URL(this.document.referrer).hostname.replace(/^www\./, '');
        return referrer === this.document.location.hostname.replace(/^www\./, '') ? undefined : referrer;
    }

    private resolvePath(url: string): string {
        return url.split(/[?#]/)[0];
    }
}