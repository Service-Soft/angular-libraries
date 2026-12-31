import { Component, signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NavLink } from '@service-soft/ngx-navigation/navigation';
import { describe, expect, MockInstance, test, vi } from 'vitest';

import { SecondaryNavComponent } from './secondary-nav.component';

// the condition reads a signal, so the link shows and hides with it.
const SHOWS_NEWS: WritableSignal<boolean> = signal(false);

const LINKS: NavLink[] = [
    // the players open below the start page, which is exact so it isn't the current page of the training
    { type: 'link', name: 'Start', route: 'football', activeRoutes: ['football/players'] },
    { type: 'link', name: 'Training', route: 'football/training' },
    { type: 'link', name: 'News', route: 'football/news', condition: () => SHOWS_NEWS() },
    { type: 'link', name: 'Association', url: 'https://example.com/football' }
];

@Component({ selector: 'ngx-page', template: '<ngx-secondary-nav label="Football" [links]="links" />', imports: [SecondaryNavComponent] })
class PageComponent {
    readonly links: NavLink[] = LINKS;
}

@Component({
    selector: 'ngx-tabs-page',
    template: '<ngx-secondary-nav label="Football" appearance="tabs" [links]="links" />',
    imports: [SecondaryNavComponent]
})
class TabsPageComponent {
    readonly links: NavLink[] = LINKS;
}

@Component({
    selector: 'ngx-folder-page',
    template: '<ngx-secondary-nav label="Football" appearance="folder" [links]="links" />',
    imports: [SecondaryNavComponent]
})
class FolderPageComponent {
    readonly links: NavLink[] = LINKS;
}

async function create(page: typeof PageComponent | typeof TabsPageComponent | typeof FolderPageComponent = PageComponent): Promise<RouterTestingHarness> {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: page }])] });
    return RouterTestingHarness.create();
}

function findLinks(harness: RouterTestingHarness): HTMLAnchorElement[] {
    return [...harness.routeNativeElement?.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Football"] a') ?? []];
}

// jsdom has no layout, so the sizes the scrolling reads are set on the elements it reads them from.
function stubLayout(element: Element | undefined | null, sizes: Partial<Record<'offsetLeft' | 'offsetWidth' | 'clientWidth', number>>): void {
    for (const [key, value] of Object.entries(sizes)) {
        Object.defineProperty(element, key, { configurable: true, value });
    }
}

describe('SecondaryNavComponent', () => {
    test('marks a link the current page on the routes below its activeRoutes as well', async () => {
        const harness: RouterTestingHarness = await create();

        await harness.navigateByUrl('/football/players/7');
        expect(findLinks(harness).map(link => link.getAttribute('aria-current') ?? undefined)).toEqual(['page', undefined, undefined]);

        await harness.navigateByUrl('/football/training');
        expect(findLinks(harness).map(link => link.getAttribute('aria-current') ?? undefined)).toEqual([undefined, 'page', undefined]);
    });

    test('is a navigation of pills, the one of the current page marked, the ones whose condition holds shown', async () => {
        const harness: RouterTestingHarness = await create();
        await harness.navigateByUrl('/football/training');

        const links: HTMLAnchorElement[] = findLinks(harness);
        expect(links.map(link => [link.textContent.trim(), link.getAttribute('href')])).toEqual([
            ['Start', '/football'],
            ['Training', '/football/training'],
            ['Association', 'https://example.com/football']
        ]);
        expect(links.map(link => link.getAttribute('aria-current') ?? undefined)).toEqual([undefined, 'page', undefined]);
        expect(links[0]?.classList).toContain('rounded-link-pill');

        SHOWS_NEWS.set(true);
        harness.detectChanges();
        await harness.fixture.whenStable();
        expect(findLinks(harness).map(link => link.textContent.trim())).toEqual(['Start', 'Training', 'News', 'Association']);
        SHOWS_NEWS.set(false);
    });

    test('is a navigation of the same links as tabs with appearance tabs, the current page moving with each navigation', async () => {
        const harness: RouterTestingHarness = await create(TabsPageComponent);
        await harness.navigateByUrl('/football/training');

        const links: HTMLAnchorElement[] = findLinks(harness);
        expect(links.map(link => [link.textContent.trim(), link.getAttribute('href')])).toEqual([
            ['Start', '/football'],
            ['Training', '/football/training'],
            ['Association', 'https://example.com/football']
        ]);
        expect(links.map(link => link.getAttribute('aria-current') ?? undefined)).toEqual([undefined, 'page', undefined]);

        links[0]?.click();
        await harness.fixture.whenStable();
        expect(findLinks(harness).map(link => link.getAttribute('aria-current') ?? undefined)).toEqual(['page', undefined, undefined]);

        await harness.navigateByUrl('/football/players/7');
        expect(findLinks(harness).map(link => link.getAttribute('aria-current') ?? undefined)).toEqual(['page', undefined, undefined]);
        await harness.navigateByUrl('/football/elsewhere');
        expect(findLinks(harness).map(link => link.getAttribute('aria-current') ?? undefined)).toEqual([undefined, undefined, undefined]);
    });

    test('is a navigation of the same links as the tabs of a folder with appearance folder', async () => {
        const harness: RouterTestingHarness = await create(FolderPageComponent);
        await harness.navigateByUrl('/football/training');

        const links: HTMLAnchorElement[] = findLinks(harness);
        expect(links.map(link => link.textContent.trim())).toEqual(['Start', 'Training', 'Association']);
        expect(links.map(link => link.getAttribute('aria-current') ?? undefined)).toEqual([undefined, 'page', undefined]);
        expect(links[1]?.classList).toContain('rounded-t-link-folder');
        expect(links[1]?.classList).toContain('aria-[current=page]:bg-surface');
    });

    test('navigates without scrolling, so the page keeps its position', async () => {
        const harness: RouterTestingHarness = await create(TabsPageComponent);
        await harness.navigateByUrl('/football/training');
        // the scrolling of the router only starts with an app that boots, which a test doesn't, so this checks what
        // the link asks the router for
        const navigateByUrl: MockInstance<Router['navigateByUrl']> = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');

        findLinks(harness)[0]?.click();
        await harness.fixture.whenStable();
        expect(navigateByUrl).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ scroll: 'manual' }));
        expect(findLinks(harness)[0]?.getAttribute('aria-current')).toBe('page');
    });

    test('scrolls the link of the current page into the middle of its row', async () => {
        const harness: RouterTestingHarness = await create();
        await harness.navigateByUrl('/football');
        const list: HTMLElement | null | undefined = harness.routeNativeElement?.querySelector('ul');
        stubLayout(list, { clientWidth: 200 });
        stubLayout(findLinks(harness)[1], { offsetLeft: 500, offsetWidth: 100 });

        await harness.navigateByUrl('/football/training');
        await harness.fixture.whenStable();
        expect(list?.scrollLeft).toBe(450);
    });
});