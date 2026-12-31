import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, test } from 'vitest';

import { provideCategoryOverviewConfig } from './category-overview-config.provider';
import { CategoryOverviewGroup } from './category-overview-group.model';
import { CategoryOverviewComponent } from './category-overview.component';

@Component({
    selector: 'ui-category-overview-host',
    template: '<ui-category-overview [groups]="groups" />',
    imports: [CategoryOverviewComponent]
})
class CategoryOverviewHostComponent {
    readonly groups: CategoryOverviewGroup[] = [
        {
            name: 'Prophylaxis',
            intro: 'Keeps your teeth healthy.',
            id: 'prophylaxis',
            items: [
                { title: 'Teeth cleaning', text: 'Removes plaque and tartar.' },
                { title: 'Fissure sealing' },
                { title: 'Anxious patients', routerLink: '/anxious-patients' }
            ]
        },
        { name: 'Implants', items: [{ title: 'Single tooth implant', text: 'Replaces one tooth.' }] }
    ];
}

/**
 * A category as it shows: the tag and text of its heading, and the titles and texts of its items.
 */
type ShownGroup = [string, string, [string, string][]];

async function render(): Promise<HTMLElement> {
    const fixture: ComponentFixture<CategoryOverviewHostComponent> = TestBed.createComponent(CategoryOverviewHostComponent);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
}

function findGroups(root: HTMLElement): ShownGroup[] {
    return [...root.querySelectorAll('section')].map(section => {
        const heading: Element | null | undefined = section.querySelector('ui-heading')?.firstElementChild;
        const items: [string, string][] = [...section.querySelectorAll('li')].map(item => {
            const title: Element | null | undefined = item.querySelector('ui-heading')?.firstElementChild;
            return [`${title?.tagName}: ${title?.textContent.trim()}`, item.querySelector('p')?.textContent ?? ''];
        });
        return [heading?.tagName ?? '', heading?.textContent ?? '', items];
    });
}

describe('CategoryOverviewComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
    });

    test('shows the items of every category in a list below its heading, their titles a level below', async () => {
        const root: HTMLElement = await render();

        expect(findGroups(root)).toEqual([
            ['H2', 'Prophylaxis', [['H3: Teeth cleaning', 'Removes plaque and tartar.'], ['H3: Fissure sealing', ''], ['H3: Anxious patients', '']]],
            ['H2', 'Implants', [['H3: Single tooth implant', 'Replaces one tooth.']]]
        ]);
        // a link to a category leads to its section
        expect(root.querySelector('section')?.id).toBe('prophylaxis');
        expect(root.querySelectorAll('section')[1]?.hasAttribute('id')).toBe(false);
        // the intro of a category below its heading, and without one an empty line that takes no space
        const intros: (Element | null)[] = [...root.querySelectorAll('section')].map(section => section.querySelector(':scope > div > p'));
        expect(intros.map(intro => intro?.textContent)).toEqual(['Keeps your teeth healthy.', '']);
        expect(intros[1]?.classList).toContain('empty:hidden');
        // the check in front of every item is decorative
        expect(root.querySelector('li svg')?.getAttribute('aria-hidden')).toBe('true');
    });

    test('makes the title of an item with a routerLink a link to its route that covers its card', async () => {
        const root: HTMLElement = await render();
        const links: HTMLAnchorElement[] = [...root.querySelectorAll('a')];

        expect(links.map(link => [link.textContent, link.getAttribute('href')])).toEqual([['Anxious patients', '/anxious-patients']]);
        expect(links[0]?.classList).toContain('after:inset-0');
        expect(links[0]?.closest('li')?.classList).toContain('relative');
    });

    test('takes the heading level the app provides', async () => {
        TestBed.configureTestingModule({ providers: [provideCategoryOverviewConfig({ headingLevel: 3 })] });
        const root: HTMLElement = await render();

        expect(findGroups(root)[0]?.[0]).toBe('H3');
        expect(findGroups(root)[0]?.[2][0]?.[0]).toBe('H4: Teeth cleaning');
    });

    test('shows the whole text of every item', async () => {
        expect((await render()).querySelector('ui-expandable-text')).toBeNull();
    });

    test('shows the first lines of the texts the app limits, with all of it in the page', async () => {
        TestBed.configureTestingModule({ providers: [provideCategoryOverviewConfig({ textLines: 2 })] });
        const root: HTMLElement = await render();
        const texts: Element[] = [...root.querySelectorAll('li ui-expandable-text')];

        expect(texts.map(text => text.textContent.trim())).toEqual(['Removes plaque and tartar.', 'Replaces one tooth.']);
        expect(texts[0]?.firstElementChild?.classList).toContain('line-clamp-2');
        // its button stays above the link that covers the card
        expect(texts[0]?.classList).toContain('relative');
    });
});