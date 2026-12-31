import { Component, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DrawerComponent } from '@service-soft/ui/drawer';
import { MenuComponent } from '@service-soft/ui/menu';
import { describe, expect, test } from 'vitest';

import { provideLanguageSwitcherConfig } from './language-switcher-config.provider';
import { LanguageSwitcherLanguage } from './language-switcher-language.model';
import { LanguageSwitcherComponent } from './language-switcher.component';

const LANGUAGES: LanguageSwitcherLanguage[] = [
    { code: 'de', label: 'Deutsch' },
    { code: 'en', label: 'English' },
    { code: 'fr', label: 'Français', href: url => `https://example.fr${url}` },
    { code: 'nl', label: 'Nederlands', href: 'https://example.nl' }
];

@Component({
    selector: 'ngx-page',
    template: `<ngx-language-switcher [languages]="languages" /><ngx-language-switcher appearance="list" current="de" [languages]="languages" />
        <ui-menu><ngx-language-switcher [languages]="languages" /></ui-menu>`,
    imports: [LanguageSwitcherComponent, MenuComponent]
})
class PageComponent {
    readonly languages: LanguageSwitcherLanguage[] = LANGUAGES;
}

@Component({
    selector: 'ngx-regional-page',
    template: '<ngx-language-switcher appearance="list" [languages]="languages" />',
    imports: [LanguageSwitcherComponent]
})
class RegionalPageComponent {
    // languages of a region, whose builds Angular i18n serves below a shorter path
    readonly languages: LanguageSwitcherLanguage[] = [
        { code: 'de-CH', label: 'Deutsch', subPath: 'de' },
        { code: 'fr-CH', label: 'Français', subPath: 'fr' }
    ];
}

// the switcher as an icon, like in a navbar: in its row, and in its drawer
@Component({
    selector: 'ngx-icon-page',
    template: `<div><ngx-language-switcher appearance="icon" [languages]="languages" /></div>
        <div><ui-drawer label="Navigation"><ngx-language-switcher appearance="icon" [languages]="languages" /></ui-drawer></div>`,
    imports: [LanguageSwitcherComponent, DrawerComponent]
})
class IconPageComponent {
    readonly languages: LanguageSwitcherLanguage[] = LANGUAGES;
}

// the text, the href, the hreflang, the lang and the aria-current of a link.
type LinkAttributes = [string, ...(string | undefined)[]];

async function render(url: string = '/orders?page=2'): Promise<HTMLElement[]> {
    const harness: RouterTestingHarness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return [...harness.routeNativeElement?.children ?? []].filter(element => element instanceof HTMLElement);
}

function findLinks(element: Element | undefined): LinkAttributes[] {
    return [...element?.querySelectorAll('a') ?? []].map(link => [
        link.textContent.trim(),
        ...['href', 'hreflang', 'lang', 'aria-current'].map(attribute => link.getAttribute(attribute) ?? undefined)
    ]);
}

describe('LanguageSwitcherComponent', () => {
    test('links to the current page in every language, the one of the LOCALE_ID marked, in a menu behind a button', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: PageComponent }])] });
        const [menu] = await render();

        const button: HTMLButtonElement | null | undefined = menu?.querySelector('button');
        expect(button?.textContent.replaceAll(/\s+/g, ' ').trim()).toBe('Language: English');
        expect(button?.querySelector('[lang="en"]')).not.toBeNull();
        expect(button?.getAttribute('popovertarget')).toBe(menu?.querySelector('ui-menu')?.id);
        expect(findLinks(menu)).toEqual([
            ['Deutsch', '/de/orders?page=2', 'de', 'de', undefined],
            ['English', '/en/orders?page=2', 'en', 'en', 'page'],
            ['Français', 'https://example.fr/orders?page=2', 'fr', 'fr', undefined],
            ['Nederlands', 'https://example.nl', 'nl', 'nl', undefined]
        ]);
    });

    test('is a navigation of links as a list, and an item that opens the links as a submenu inside of a menu', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideRouter([{ path: '**', component: PageComponent }]),
                provideLanguageSwitcherConfig({ label: 'Sprache', href: (url, code) => `/${code}/app${url}` })
            ]
        });
        const [, list, menu] = await render();

        expect(list?.querySelector('nav')?.getAttribute('aria-label')).toBe('Sprache');
        expect(findLinks(list).slice(0, 2)).toEqual([
            ['Deutsch', '/de/app/orders?page=2', 'de', 'de', 'page'],
            ['English', '/en/app/orders?page=2', 'en', 'en', undefined]
        ]);
        // an item of the menu, which opens the links as a submenu
        const item: HTMLButtonElement | null | undefined = menu?.querySelector('ui-menu-item button');
        const submenu: HTMLElement | null | undefined = menu?.querySelector('ui-menu ui-menu');
        expect(item?.getAttribute('popovertarget')).toBe(submenu?.id);
        expect(item?.textContent.replaceAll(/\s+/g, ' ').trim()).toBe('Sprache: English');
        expect(submenu?.querySelectorAll('a[ui-menu-link]').length).toBe(4);
    });

    test('links to the path a language is served below, and names it by its code', async () => {
        TestBed.configureTestingModule({
            providers: [provideRouter([{ path: '**', component: RegionalPageComponent }]), { provide: LOCALE_ID, useValue: 'fr-CH' }]
        });
        const [list] = await render();

        expect(findLinks(list)).toEqual([
            ['Deutsch', '/de/orders?page=2', 'de-CH', 'de-CH', undefined],
            ['Français', '/fr/orders?page=2', 'fr-CH', 'fr-CH', 'page']
        ]);
    });

    test('leaves out the path of a language the url of the app starts with, so a switch never adds one more', async () => {
        // like the page for unknown urls of a dev server that serves only the build of the other language
        TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: RegionalPageComponent }])] });
        const [list] = await render('/fr/orders?page=2');

        expect(findLinks(list).map(([, href]) => href)).toEqual(['/de/orders?page=2', '/fr/orders?page=2']);
    });

    test('leaves out the path of a language that is all of the url, but not one that only starts like it', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: RegionalPageComponent }])] });
        const [home] = await render('/fr?page=2');
        expect(findLinks(home).map(([, href]) => href)).toEqual(['/de/?page=2', '/fr/?page=2']);

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: RegionalPageComponent }])] });
        const [page] = await render('/frames');
        expect(findLinks(page).map(([, href]) => href)).toEqual(['/de/frames', '/fr/frames']);
    });

    test('gives the href of the config the code and the path of a language', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideRouter([{ path: '**', component: RegionalPageComponent }]),
                provideLanguageSwitcherConfig({ href: (url, code, subPath) => `https://${subPath}.example.ch${url}#${code}` })
            ]
        });
        const [list] = await render();

        expect(findLinks(list).map(([, href]) => href)).toEqual([
            'https://de.example.ch/orders?page=2#de-CH',
            'https://fr.example.ch/orders?page=2#fr-CH'
        ]);
    });

    test('shows only the icon, named by the current language, and in a drawer a row of it with the language', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: IconPageComponent }])] });
        const [row, drawer] = await render();

        const iconButton: HTMLButtonElement | null | undefined = row?.querySelector('button[ui-button]');
        expect(iconButton?.getAttribute('aria-label')).toBe('Language: English');
        expect(iconButton?.textContent.trim()).toBe('');
        expect(findLinks(row).map(([text]) => text)).toEqual(['Deutsch', 'English', 'Français', 'Nederlands']);

        // a row like the links of the drawer, not a button of its own
        const drawerButton: HTMLButtonElement | null | undefined = drawer?.querySelector('button[ui-link]');
        expect(drawerButton?.getAttribute('aria-label')).toBeNull();
        expect(drawerButton?.textContent.replaceAll(/\s+/g, ' ').trim()).toBe('Language: English');
        expect(drawerButton?.querySelector('[lang="en"]')).not.toBeNull();
    });
});