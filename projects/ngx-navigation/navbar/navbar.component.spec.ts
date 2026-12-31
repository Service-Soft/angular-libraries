import { ViewportScroller } from '@angular/common';
import { Component, inject, InjectionToken, input, InputSignal, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { faPhone } from '@fortawesome/free-solid-svg-icons/faPhone';
import { NavButtonComponent } from '@service-soft/ngx-navigation/nav-button';
import { NavElementComponents, NavElementLayout } from '@service-soft/ngx-navigation/nav-element';
import { NavLinkComponent } from '@service-soft/ngx-navigation/nav-link';
import { NavMenuComponent } from '@service-soft/ngx-navigation/nav-menu';
import { NavTitleComponent } from '@service-soft/ngx-navigation/nav-title';
import { NavbarRow, NavLink, NavRoute, NavRouteCondition, provideNavigationConfig } from '@service-soft/ngx-navigation/navigation';
import { MenuComponent, MenuItemComponent } from '@service-soft/ui/menu';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { afterEach, beforeEach, describe, expect, MockInstance, test, vi } from 'vitest';

import { provideNavbarConfig } from './navbar-config.provider';
import { NavbarComponent } from './navbar.component';

@Component({ selector: 'ngx-page', template: '' })
class PageComponent {}

// a component of the app in place of the one for links, with the same inputs.
@Component({ selector: 'ngx-star-link', template: '<a class="star" [attr.data-layout]="layout()">★ {{ element().name }}</a>' })
class StarLinkComponent {
    readonly element: InputSignal<NavLink> = input.required<NavLink>();
    readonly layout: InputSignal<NavElementLayout> = input.required<NavElementLayout>();
}

/**
 * The data of a route of the tests that only a role may open.
 */
type RoleRouteData = {
    /**
     * The role that may open it.
     */
    role?: string
};

const LOGGED_IN: InjectionToken<WritableSignal<boolean>> = new InjectionToken('LOGGED_IN', { providedIn: 'root', factory: () => signal(false) });

const ROWS: NavbarRow[] = [
    {
        elements: [
            { type: 'title', title: 'Shop', link: { route: '' }, collapse: 'never' },
            { type: 'link', name: 'Orders', route: 'orders', collapse: 'md' },
            { type: 'link', name: 'Docs', url: 'https://example.com/docs', openInNewTab: true, position: 'center' },
            { type: 'menu', name: 'Account', position: 'end', elements: [{ type: 'link', name: 'Profile', route: 'profile' }] },
            { type: 'button', name: 'Log out', position: 'end', condition: () => inject(LOGGED_IN)(), action: () => inject(LOGGED_IN).set(false) }
        ]
    }
];

const COMPONENTS: Partial<NavElementComponents> = {
    title: NavTitleComponent,
    link: NavLinkComponent,
    menu: NavMenuComponent,
    button: NavButtonComponent
};

@Component({
    selector: 'ngx-navbar-host',
    template: '<ngx-navbar [rows]="rows" [components]="components" /><main><p>Page</p></main>',
    imports: [NavbarComponent]
})
class NavbarHostComponent {
    rows: NavbarRow[] = ROWS;
    components: Partial<NavElementComponents> = COMPONENTS;
}

// a sticky navbar with a bar of opening hours below its rows, above a page with a part to link to.
@Component({
    selector: 'ngx-sticky-navbar-host',
    template: `
        <ngx-navbar style="position: sticky" [rows]="rows" [components]="components"><p>Open today until 18:00</p></ngx-navbar>
        <main><h2 id="prices">Prices</h2></main>
    `,
    imports: [NavbarComponent]
})
class StickyNavbarHostComponent {
    rows: NavbarRow[] = ROWS;
    components: Partial<NavElementComponents> = COMPONENTS;
}

async function render(
    rows: NavbarRow[] = ROWS,
    components: Partial<NavElementComponents> = COMPONENTS
): Promise<[ComponentFixture<NavbarHostComponent>, HTMLElement]> {
    TestBed.configureTestingModule({
        providers: [provideRouter([{ path: '', component: PageComponent }, { path: 'orders', component: PageComponent }])]
    });
    const fixture: ComponentFixture<NavbarHostComponent> = TestBed.createComponent(NavbarHostComponent);
    fixture.componentInstance.rows = rows;
    fixture.componentInstance.components = components;
    // like the first navigation of an app, which tells the links which one is the current page
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findTexts(elements: Iterable<Element>): string[] {
    return [...elements].map(element => element.textContent.replaceAll(/\s+/g, ' ').trim());
}

describe('NavbarComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
    });

    test('starts with a button that moves the focus past the navigation to the content, shown only while it has the focus', async () => {
        const [, root] = await render();
        const skip: HTMLButtonElement | null = root.querySelector('header > button');

        // before every link of the navigation
        expect(skip?.compareDocumentPosition(root.querySelector('nav a') ?? skip) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(skip?.textContent.trim()).toBe('Skip to content');
        // only for screen readers while it doesn't have the focus, a button with its padding once it has it
        expect(skip?.classList).toContain('not-focus:sr-only');

        skip?.click();
        const main: HTMLElement | null = root.querySelector('main');
        expect(document.activeElement).toBe(main);
        // focusable by script, not a stop of the tab key
        expect(main?.getAttribute('tabindex')).toBe('-1');
    });

    test('places the elements at the start, in the center and at the end of their row, and links them', async () => {
        const [, root] = await render();
        const groups: Element[] = [...root.querySelectorAll('header > nav > ngx-nav-row > div')];

        // the menu is in the page while it is closed, after the button that opens it
        // the link to another site says to screen readers that it opens in a new tab
        expect(findTexts(groups)).toEqual(['Shop Orders', 'Docs (opens in a new tab)', 'Account Profile']);
        expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe('Navigation');
        const links: HTMLAnchorElement[] = [...root.querySelectorAll<HTMLAnchorElement>('header > nav a')];
        expect(links.map(link => link.getAttribute('href'))).toEqual(['/', '/orders', 'https://example.com/docs', '/profile']);
        expect(links[2]?.target).toBe('_blank');
        expect(links[2]?.rel).toBe('noopener noreferrer');
        // the start page is the current page
        expect(links[0]?.getAttribute('aria-current')).toBe('page');
        expect(links[1]?.hasAttribute('aria-current')).toBe(false);
    });

    test('marks the link to a route with pages below it as the current page on each of them, and the start page not', async () => {
        const bank: NavRoute = {
            path: 'bank',
            title: 'Bank',
            children: [
                { path: '', pathMatch: 'full', redirectTo: 'transactions' },
                { path: 'transactions', component: PageComponent },
                { path: 'accounts', component: PageComponent }
            ]
        };
        const [fixture, root] = await render(
            [{ elements: [{ type: 'title', title: 'Shop', link: { route: '' } }, { type: 'link', name: 'Bank', route: bank }] }],
            { title: NavTitleComponent, link: NavLinkComponent }
        );
        TestBed.inject(Router).resetConfig([{ path: '', component: PageComponent }, bank]);

        for (const url of ['/bank', '/bank/accounts']) {
            await TestBed.inject(Router).navigateByUrl(url);
            await fixture.whenStable();
            const [title, link] = [...root.querySelectorAll<HTMLAnchorElement>('header > nav a')];
            expect([title?.hasAttribute('aria-current'), link?.getAttribute('aria-current')]).toEqual([false, 'page']);
        }
    });

    test('draws the navigation on the surface, or in a theme color while the drawer keeps its own, above the page', async () => {
        TestBed.configureTestingModule({ providers: [provideNavbarConfig({ color: 'primary' })] });
        const [, root] = await render();

        expect(root.querySelector('header > nav')?.className).toBe('surface-primary');
        // stacked above the page that follows, with the shadow of dark mode, which shows on a section of its color
        expect(root.querySelector('header')?.className).toBe('dark relative shadow-1 z-10');
        // the drawer keeps the mode of the page and its own color
        expect(root.querySelector('header dialog')).toBeNull();
        expect(root.querySelector('dialog')?.className).not.toContain('surface-primary');
    });

    test('draws the navigation on the surface by default, with the shadow of the mode of the page', async () => {
        const [, root] = await render();

        expect(root.querySelector('header > nav')?.className).toBe('bg-surface text-on-surface');
        expect(root.querySelector('header')?.className).toBe('relative shadow-1 z-10');
    });

    test('spans the window with its rows, which keep their sides on a phone, or the width of the content of the page', async () => {
        const [, fullRoot] = await render();
        const fullRow: Element | null = fullRoot.querySelector('ngx-nav-row');
        expect(fullRow?.classList).not.toContain('max-w-section');
        // the title stays at the start and the menu button at the end, even on a phone
        expect(fullRow?.children[0]?.classList).toContain('justify-start');
        expect(fullRow?.children[0]?.classList).not.toContain('basis-full');

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: [provideNavigationConfig({ rowWidth: 'content' })] });
        const [, contentRoot] = await render();
        expect(contentRoot.querySelector('ngx-nav-row')?.classList).toContain('max-w-section');
    });

    test('shows its content below the rows, in the header but outside of the navigation', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture: ComponentFixture<StickyNavbarHostComponent> = TestBed.createComponent(StickyNavbarHostComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        const bar: HTMLElement | null = root.querySelector('header > nav + p');
        expect(bar?.textContent).toBe('Open today until 18:00');
        expect(bar?.closest('nav')).toBeNull();
    });

    test('scrolls a part of the page a link leads to below the navbar while it is sticky, rather than behind it', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture: ComponentFixture<StickyNavbarHostComponent> = TestBed.createComponent(StickyNavbarHostComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        document.body.append(root);
        const navbar: HTMLElement = root.querySelector('ngx-navbar') ?? root;
        // the height the browser lays it out in, which the test environment doesn't
        navbar.getBoundingClientRect = () => DOMRect.fromRect({ height: 112 });
        const scrollTo: MockInstance<typeof window.scrollTo> = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
        try {
            TestBed.inject(ViewportScroller).scrollToAnchor('prices');
            expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ top: -112 }));

            // scrolling away with the page, it covers nothing
            navbar.style.position = 'static';
            TestBed.inject(ViewportScroller).scrollToAnchor('prices');
            expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ top: 0 }));
        }
        finally {
            scrollTo.mockRestore();
            root.remove();
        }
    });

    test('keeps the center in the middle, or, without a center, gives the end what the start leaves', async () => {
        const [, centeredRoot] = await render();
        const centered: Element[] = [...centeredRoot.querySelector('ngx-nav-row')?.children ?? []];
        // the start and the end take the same space on both sides of the center
        expect([centered[0]?.classList.contains('flex-1'), centered[2]?.classList.contains('flex-1')]).toEqual([true, true]);

        TestBed.resetTestingModule();
        const [, sideRoot] = await render(
            [{ elements: [{ type: 'title', title: 'Shop' }, { type: 'link', name: 'Orders', route: 'orders', position: 'end' }] }],
            { title: NavTitleComponent, link: NavLinkComponent }
        );
        const side: Element[] = [...sideRoot.querySelector('ngx-nav-row')?.children ?? []];
        // the title is as wide as itself, so the links at the end only wrap where the row is full
        expect([side[0]?.classList.contains('flex-1'), side[2]?.classList.contains('flex-1')]).toEqual([false, true]);
    });

    test('leaves an element that hides out of the navbar up to its width, without moving it into the drawer', async () => {
        const rows: NavbarRow[] = [
            {
                elements: [
                    // the name below the title, which a phone has no room for, while the link stays
                    { type: 'title', title: 'Shop', subtitle: 'Since 1990', link: { route: '' }, hide: 'sm', collapse: 'md' },
                    { type: 'link', name: 'Orders', route: 'orders', position: 'end', collapse: 'never' }
                ]
            }
        ];
        const [, root] = await render(rows, { title: NavTitleComponent, link: NavLinkComponent });
        const [title] = [...root.querySelectorAll('header > nav > ngx-nav-row > div > div')];

        expect(title?.className).toBe('hidden items-center md:flex');
        // never in the drawer, whatever its collapse, so there is no drawer to open
        expect(root.querySelectorAll('dialog ul > li')).toHaveLength(0);
        expect(root.querySelector('header button[aria-label="Open the navigation"]')).toBeNull();
        // the title in two lines, both in its link
        const link: HTMLAnchorElement | null | undefined = title?.querySelector('a');
        expect(link?.textContent.replaceAll(/\s+/g, ' ').trim()).toBe('Shop Since 1990');
        expect(link?.querySelector('.text-body-sm')?.textContent.trim()).toBe('Since 1990');
    });

    test('shows the logo and the name of a title in one link, the name only for screen readers up to its width', async () => {
        const rows: NavbarRow[] = [
            {
                elements: [
                    {
                        type: 'title',
                        title: 'Shop',
                        subtitle: 'Since 1990',
                        logo: { url: '/logo.svg', width: 40, height: 40, priority: true },
                        hideText: 'sm',
                        link: { route: '' },
                        collapse: 'never'
                    }
                ]
            }
        ];
        const [, root] = await render(rows, { title: NavTitleComponent });
        const links: HTMLAnchorElement[] = [...root.querySelectorAll<HTMLAnchorElement>('header > nav a')];

        // one stop of the keyboard for both, named by the text, as the logo is decorative
        expect(links).toHaveLength(1);
        expect(links[0]?.querySelector('img')?.getAttribute('alt')).toBe('');
        // at the top of every page, so it loads right away
        expect(links[0]?.querySelector('img')?.getAttribute('loading')).toBe('eager');
        expect(links[0]?.querySelector('img')?.getAttribute('fetchpriority')).toBe('high');
        expect(links[0]?.textContent.replaceAll(/\s+/g, ' ').trim()).toBe('Shop Since 1990');
        // on a phone the logo alone, the text still there for screen readers
        expect(links[0]?.querySelector('img + span')?.classList).toContain('max-md:sr-only');
    });

    test('shows only the icon of a link in its row up to its width, its name for screen readers, and the name in the drawer', async () => {
        const rows: NavbarRow[] = [{ elements: [{ type: 'link', name: 'Call us', url: 'tel:+4923112345', icon: faPhone, hideText: 'md', collapse: 'md' }] }];
        const [, root] = await render(rows, { link: NavLinkComponent });
        const rowLink: HTMLAnchorElement | null = root.querySelector('header > nav a[href^="tel:"]');
        const drawerLink: HTMLAnchorElement | null = root.querySelector('dialog a[href^="tel:"]');

        expect(rowLink?.querySelector('svg')).not.toBeNull();
        expect(rowLink?.querySelector('[data-text]')?.classList).toContain('max-lg:sr-only');
        expect(rowLink?.textContent.trim()).toBe('Call us');
        expect(drawerLink?.querySelector('[data-text]')?.className).not.toContain('sr-only');
    });

    test('marks the current page as a tinted pill, as the config of the navigation says, underlined by default', async () => {
        const rows: NavbarRow[] = [{ elements: [{ type: 'link', name: 'Home', route: '', collapse: 'never' }] }];
        const [, underlined] = await render(rows, { link: NavLinkComponent });
        expect(underlined.querySelector('header > nav a[aria-current="page"]')?.classList).toContain('aria-[current=page]:underline');

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: [provideNavigationConfig({ linkAppearance: 'nav-pill' })] });
        const [, root] = await render(rows, { link: NavLinkComponent });
        const current: HTMLAnchorElement | null = root.querySelector('header > nav a[aria-current="page"]');
        expect(current?.classList).toContain('aria-[current=page]:bg-primary-tint');
        expect(current?.classList).not.toContain('aria-[current=page]:underline');
    });

    test('moves elements into the drawer up to their collapse, with a button that opens it for as long', async () => {
        const [fixture, root] = await render();
        const items: Element[] = [...root.querySelectorAll('header > nav > ngx-nav-row > div > div')];
        const drawerItems: Element[] = [...root.querySelector('dialog ul')?.children ?? []];

        expect(items.map(item => item.className)).toEqual([
            'flex items-center',
            'hidden items-center lg:flex',
            'hidden items-center md:flex',
            'hidden items-center md:flex',
            'flex lg:hidden'
        ]);
        // the title never collapses, so the drawer has the others, only below the width they collapse at
        expect(findTexts(drawerItems)).toEqual(['Orders', 'Docs (opens in a new tab)', 'Account Profile']);
        expect(drawerItems.map(item => item.className)).toEqual(['lg:hidden', 'md:hidden', 'md:hidden']);
        // a menu is a section that opens in the drawer
        expect(drawerItems[2]?.querySelector('details summary')?.textContent).toContain('Account');

        const menuButton: HTMLButtonElement | null = root.querySelector('button[aria-label="Open the navigation"]');
        menuButton?.click();
        await fixture.whenStable();
        expect(root.querySelector('dialog')?.open).toBe(true);

        // following a link leaves the drawer behind
        await TestBed.inject(Router).navigateByUrl('/orders');
        await fixture.whenStable();
        expect(root.querySelector('dialog')?.open).toBe(false);
    });

    test('has no button for the drawer while nothing collapses, and takes the default collapse from the config', async () => {
        TestBed.configureTestingModule({ providers: [provideNavbarConfig({ collapse: 'never', labels: { navigation: 'Main' } })] });
        const [, root] = await render([{ elements: [{ type: 'link', name: 'Orders', route: 'orders' }] }], { link: NavLinkComponent });

        expect(root.querySelector('button[aria-label="Open the navigation"]')).toBeNull();
        expect(root.querySelector('dialog ul')?.children).toHaveLength(0);
        expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe('Main');
    });

    test('shows an element while its condition holds, following the signals it reads, and runs buttons in an injection context', async () => {
        const [fixture, root] = await render();
        expect(root.textContent).not.toContain('Log out');

        TestBed.inject(LOGGED_IN).set(true);
        await fixture.whenStable();
        const logOut: HTMLButtonElement | undefined = [...root.querySelectorAll<HTMLButtonElement>('header > nav button')]
            .find(button => button.textContent.includes('Log out'));
        logOut?.click();
        await fixture.whenStable();

        expect(TestBed.inject(LOGGED_IN)()).toBe(false);
        expect(root.textContent).not.toContain('Log out');
    });

    test('shows a link to a route while the routeCondition passes for the route and its parents, following the signals it reads', async () => {
        const role: WritableSignal<string> = signal('clerk');
        // like the permissions of a route the permissionGuard of ngx-auth reads from its data
        const routeCondition: NavRouteCondition = route => {
            const data: RoleRouteData = route.data ?? {};
            return data.role == undefined || data.role === role();
        };
        TestBed.configureTestingModule({
            providers: [
                provideRouter([
                    { path: '', component: PageComponent },
                    { path: 'orders', component: PageComponent, data: { role: 'clerk' } },
                    { path: 'admin', data: { role: 'admin' }, children: [{ path: 'users', component: PageComponent }] }
                ]),
                provideNavigationConfig({ routeCondition })
            ]
        });
        const fixture: ComponentFixture<NavbarHostComponent> = TestBed.createComponent(NavbarHostComponent);
        fixture.componentInstance.rows = [
            {
                elements: [
                    { type: 'link', name: 'Orders', route: 'orders', collapse: 'never' },
                    { type: 'link', name: 'Users', route: '/admin/users', collapse: 'never' },
                    { type: 'link', name: 'Reports', route: { path: 'reports', title: 'Reports', data: { role: 'admin' } }, collapse: 'never' },
                    { type: 'link', name: 'Unknown', route: 'orders/1', collapse: 'never' },
                    { type: 'link', name: 'Docs', url: 'https://example.com/docs', collapse: 'never' }
                ]
            }
        ];
        fixture.componentInstance.components = { link: NavLinkComponent };
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect(findTexts(root.querySelectorAll('header > nav a'))).toEqual(['Orders', 'Unknown', 'Docs']);

        role.set('admin');
        await fixture.whenStable();
        expect(findTexts(root.querySelectorAll('header > nav a'))).toEqual(['Users', 'Reports', 'Unknown', 'Docs']);
    });

    test('shows a type with a component of the app in place of the one of the library', async () => {
        const [, root] = await render([{ elements: [{ type: 'link', name: 'Orders', route: 'orders', collapse: 'always' }] }], { link: StarLinkComponent });

        expect(root.querySelector('header > nav a.star')?.textContent).toBe('★ Orders');
        expect(root.querySelector('header > nav a.star')?.getAttribute('data-layout')).toBe('row');
        expect(root.querySelector('dialog a.star')?.getAttribute('data-layout')).toBe('drawer');
    });

    test('throws in development builds for a type without a component, and for a component nothing uses', async () => {
        const { button, ...withoutButton } = COMPONENTS;
        expect(button).toBe(NavButtonComponent);
        // the error handler of the app gets them first, whose default would log them
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        // the button is hidden by its condition, but it may show later, so it needs its component anyway
        await expect(render(ROWS, withoutButton))
            .rejects.toThrow('The navbar needs a component for "button", which are used but missing in its components.');

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        await expect(render([{ elements: [{ type: 'link', name: 'Orders', route: 'orders' }] }], { link: NavLinkComponent, menu: NavMenuComponent }))
            .rejects.toThrow('The navbar has a component for "menu", which nothing uses.');
        expect(errors).toHaveLength(2);
    });

    test('shows a custom component inside a menu, as menu items there and as itself in the drawer', async () => {
        const rows: NavbarRow[] = [
            {
                elements: [
                    {
                        type: 'menu',
                        name: 'Language',
                        collapse: 'md',
                        elements: [{ type: 'custom', component: LanguageSwitchComponent, inputs: { languages: ['English', 'Deutsch'] } }]
                    }
                ]
            }
        ];
        const [, root] = await render(rows, { menu: NavMenuComponent });

        expect(findTexts(root.querySelectorAll('header > nav ui-menu button'))).toEqual(['English', 'Deutsch']);
        expect(findTexts(root.querySelectorAll('dialog ngx-language-switch span'))).toEqual(['English', 'Deutsch']);
    });
});

// a component of the app inside a menu: menu items there, plain texts in the drawer.
@Component({
    selector: 'ngx-language-switch',
    template: `@for (language of languages(); track language) {
        @if (menu) { <ui-menu-item>{{ language }}</ui-menu-item> } @else { <span>{{ language }}</span> }
    }`,
    imports: [MenuItemComponent]
})
class LanguageSwitchComponent {
    readonly languages: InputSignal<string[]> = input.required<string[]>();
    protected readonly menu: MenuComponent | null = inject(MenuComponent, { optional: true });
}