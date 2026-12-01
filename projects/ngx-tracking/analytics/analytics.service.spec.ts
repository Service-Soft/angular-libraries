import { Component, EnvironmentProviders, LOCALE_ID, PLATFORM_ID, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ConsentService, provideTrackingConsent } from '@service-soft/ngx-tracking/consent';
import { afterEach, beforeEach, describe, expect, MockInstance, test, vi } from 'vitest';
import { AnalyticsEventModel, AnalyticsPageViewModel } from 'zibri-contract';

import { provideAnalytics } from './analytics.provider';
import { AnalyticsService } from './analytics.service';

const ANALYTICS_URL: string = 'https://api.example.com/analytics';

@Component({ selector: 'ngx-page', template: '' })
class PageComponent {}

let fetchSpy: MockInstance<typeof fetch>;

// an app like a website sets it up: counted for everyone, and listed in the consent dialog. The service itself is
// never injected here, like in an app that sends no events.
function setUp(...providers: (Provider | EnvironmentProviders)[]): Router {
    TestBed.configureTestingModule({
        providers: [
            provideRouter([{ path: '**', component: PageComponent }]),
            provideTrackingConsent({
                trackings: [{ name: 'Statistics', description: ['Counts visits.'], service: AnalyticsService }],
                ui: async () => (await import('@service-soft/ngx-tracking/consent-dialog')).ConsentDialogUi
            }),
            provideAnalytics({ url: ANALYTICS_URL }),
            { provide: LOCALE_ID, useValue: 'de' },
            ...providers
        ]
    });
    return TestBed.inject(Router);
}

// opens the page like the browser does, before the app starts.
function openPage(url: string, referrer: string = ''): void {
    history.replaceState(undefined, '', url);
    Object.defineProperty(document, 'referrer', { value: referrer, configurable: true });
}

function findSentBodies(endpoint: string): unknown[] {
    return fetchSpy.mock.calls
        .filter(([url]) => url === `${ANALYTICS_URL}/${endpoint}`)
        .map(([, init]): unknown => JSON.parse(typeof init?.body === 'string' ? init.body : ''));
}

function findPageViews(): AnalyticsPageViewModel[] {
    return findSentBodies('page-views') as AnalyticsPageViewModel[];
}

function findEvents(): AnalyticsEventModel[] {
    return findSentBodies('events') as AnalyticsEventModel[];
}

describe('AnalyticsService', () => {
    beforeEach(() => {
        fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response());
    });

    afterEach(() => {
        vi.restoreAllMocks();
        localStorage.clear();
        sessionStorage.clear();
        openPage('/');
    });

    test('counts every page view without consent, the first one as the entry, and stores nothing', async () => {
        openPage('/takeover');
        const router: Router = setUp();
        await router.navigateByUrl('/takeover?step=2#form');
        await router.navigateByUrl('/contact');

        const [entry, next] = findPageViews();
        expect(entry).toEqual({ visitId: expect.any(String) as string, domain: location.hostname, path: '/takeover', language: 'de', entry: true, source: {} });
        expect(next).toEqual({ ...entry, path: '/contact', entry: false });
        expect(localStorage.length).toBe(0);
        expect(sessionStorage.length).toBe(0);
    });

    test('sends with fetch, as json, without credentials and surviving the page', async () => {
        await setUp().navigateByUrl('/');

        expect(fetchSpy).toHaveBeenCalledWith(`${ANALYTICS_URL}/page-views`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: expect.any(String) as string,
            credentials: 'omit',
            keepalive: true
        });
    });

    test('takes the source once, at the entry: the external referrer without www. and the utm parameters', async () => {
        openPage('/?utm_source=newsletter&utm_medium=email&utm_campaign=spring&utm_term=bikes&utm_content=banner&page=1', 'https://www.google.com/search?q=bikes');
        const router: Router = setUp();
        await router.navigateByUrl('/?utm_source=newsletter&utm_medium=email&utm_campaign=spring&utm_term=bikes&utm_content=banner&page=1');
        await router.navigateByUrl('/takeover?utm_source=other');

        expect(findPageViews().map(pageView => pageView.source)).toEqual([
            { referrer: 'google.com', utmSource: 'newsletter', utmMedium: 'email', utmCampaign: 'spring', utmTerm: 'bikes', utmContent: 'banner' },
            { referrer: 'google.com', utmSource: 'newsletter', utmMedium: 'email', utmCampaign: 'spring', utmTerm: 'bikes', utmContent: 'banner' }
        ]);
    });

    test('has no referrer when the visit came from the site itself', async () => {
        openPage('/contact', `${location.origin}/takeover`);
        await setUp().navigateByUrl('/contact');

        expect(findPageViews()[0].source).toEqual({});
    });

    test('sends events with the visit and the current page', async () => {
        openPage('/takeover?utm_source=newsletter', 'https://partner.example.org/');
        const router: Router = setUp();
        await router.navigateByUrl('/takeover?utm_source=newsletter');
        TestBed.inject(AnalyticsService).trackEvent('contact-form-sent', 'contact');
        TestBed.inject(AnalyticsService).trackEvent('phone-clicked');

        const [pageView] = findPageViews();
        expect(findEvents()).toEqual([
            {
                visitId: pageView.visitId,
                domain: location.hostname,
                name: 'contact-form-sent',
                category: 'contact',
                path: '/takeover',
                language: 'de',
                source: { referrer: 'partner.example.org', utmSource: 'newsletter' }
            },
            {
                visitId: pageView.visitId,
                domain: location.hostname,
                name: 'phone-clicked',
                path: '/takeover',
                language: 'de',
                source: { referrer: 'partner.example.org', utmSource: 'newsletter' }
            }
        ]);
    });

    test('with consent, sends a visitor id and keeps the visit over a reload', async () => {
        openPage('/?utm_source=newsletter');
        let router: Router = setUp();
        await TestBed.inject(ConsentService).allowAll();
        await router.navigateByUrl('/?utm_source=newsletter');
        TestBed.inject(AnalyticsService).trackEvent('email-clicked');

        const [entry] = findPageViews();
        expect(entry).toEqual({
            visitId: expect.any(String) as string,
            visitorId: expect.any(String) as string,
            domain: location.hostname,
            path: '/',
            language: 'de',
            entry: true,
            source: { utmSource: 'newsletter' }
        });
        expect(findEvents()[0]).toEqual(expect.objectContaining({ visitId: entry.visitId, visitorId: entry.visitorId }));
        expect(localStorage.getItem('ngxTrackingAnalyticsVisitor')).toBe(entry.visitorId);
        expect(JSON.parse(sessionStorage.getItem('ngxTrackingAnalyticsVisit') ?? '')).toEqual({ visitId: entry.visitId, source: entry.source });

        // the user reloads another page of the visit, whose url has no utm parameters anymore
        TestBed.resetTestingModule();
        openPage('/takeover');
        router = setUp();
        await router.navigateByUrl('/takeover');

        expect(findPageViews()[1]).toEqual({ ...entry, path: '/takeover', entry: false });
    });

    test('continues the visit with a visitor id once the user consents, and without once they withdraw', async () => {
        const router: Router = setUp();
        const consentService: ConsentService = TestBed.inject(ConsentService);
        await router.navigateByUrl('/');
        await consentService.allowAll();
        await router.navigateByUrl('/takeover');
        await consentService.allowOnlyRequired();

        expect(localStorage.getItem('ngxTrackingAnalyticsVisitor')).toBeNull();
        expect(sessionStorage.getItem('ngxTrackingAnalyticsVisit')).toBeNull();

        await router.navigateByUrl('/contact');
        const [beforeConsent, withConsent, afterWithdrawal] = findPageViews();
        expect(beforeConsent.visitorId).toBeUndefined();
        expect(withConsent).toEqual({ ...beforeConsent, path: '/takeover', entry: false, visitorId: expect.any(String) as string });
        expect(afterWithdrawal).toEqual({ ...beforeConsent, path: '/contact', entry: false });
        expect(localStorage.getItem('ngxTrackingAnalyticsVisitor')).toBeNull();
    });

    test('deletes the ids once the choices of the user expired, and sends them no longer', async () => {
        // allowed when the choices were made, two months ago, longer than they are kept
        localStorage.setItem('ngxTrackingAnalytics', JSON.stringify({ enabled: true }));
        localStorage.setItem('trackingConsentChoices', JSON.stringify({ madeAt: new Date(Date.now() - 5_259_492_000).toISOString() }));
        localStorage.setItem('ngxTrackingAnalyticsVisitor', 'visitor-of-the-expired-consent');
        sessionStorage.setItem('ngxTrackingAnalyticsVisit', JSON.stringify({ visitId: 'visit-of-the-expired-consent', source: {} }));

        await setUp().navigateByUrl('/');

        const [pageView] = findPageViews();
        expect(TestBed.inject(AnalyticsService).enabled()).toBe(false);
        expect(pageView.visitorId).toBeUndefined();
        expect(pageView.visitId).not.toBe('visit-of-the-expired-consent');
        expect(pageView.entry).toBe(true);
        expect(localStorage.getItem('ngxTrackingAnalyticsVisitor')).toBeNull();
        expect(sessionStorage.getItem('ngxTrackingAnalyticsVisit')).toBeNull();
    });

    test('keeps the app running when sending fails', async () => {
        fetchSpy.mockRejectedValue(new TypeError('Failed to fetch'));
        const router: Router = setUp();

        await expect(router.navigateByUrl('/')).resolves.toBe(true);
        TestBed.inject(AnalyticsService).trackEvent('contact-form-sent');
        expect(fetchSpy).toHaveBeenCalledTimes(2);
    });

    test('sends and stores nothing on the server', async () => {
        localStorage.setItem('ngxTrackingAnalytics', JSON.stringify({ enabled: true }));
        const router: Router = setUp({ provide: PLATFORM_ID, useValue: 'server' });
        await router.navigateByUrl('/');
        TestBed.inject(AnalyticsService).trackEvent('contact-form-sent');

        expect(fetchSpy).not.toHaveBeenCalled();
        expect(sessionStorage.length).toBe(0);
        expect(localStorage.getItem('ngxTrackingAnalyticsVisitor')).toBeNull();
    });
});