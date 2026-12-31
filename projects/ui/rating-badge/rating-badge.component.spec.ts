import { Component, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResponsiveValue } from '@service-soft/ui/breakpoint';
import { describe, expect, test } from 'vitest';

import { provideRatingBadgeConfig } from './rating-badge-config.provider';
import { RatingBadgeComponent } from './rating-badge.component';

@Component({
    selector: 'ui-rating-badge-host',
    template: `
        <a ui-rating-badge href="https://example.com/reviews" target="_blank" [value]="4.4"></a>
        <a ui-rating-badge href="/reviews" [value]="3"></a>
    `,
    imports: [RatingBadgeComponent]
})
class RatingBadgeHostComponent {}

@Component({
    selector: 'ui-rating-badge-count-host',
    template: `
        <a ui-rating-badge href="https://example.com/reviews" target="_blank" variant="card" [value]="4.9" [count]="40"></a>
        <a ui-rating-badge href="/reviews" [value]="5" [count]="1"></a>
    `,
    imports: [RatingBadgeComponent]
})
class RatingBadgeCountHostComponent {}

@Component({
    selector: 'ui-rating-badge-compact-host',
    template: `
        <a ui-rating-badge href="/reviews" compact [value]="4.4" [count]="40"></a>
        <a ui-rating-badge href="/reviews" variant="card" compact [value]="4.4" [count]="40"></a>
    `,
    imports: [RatingBadgeComponent]
})
class RatingBadgeCompactHostComponent {}

@Component({
    selector: 'ui-rating-badge-responsive-host',
    template: '<a ui-rating-badge href="/reviews" variant="card" [compact]="compact" [value]="4.4" [count]="40"></a>',
    imports: [RatingBadgeComponent]
})
class RatingBadgeResponsiveHostComponent {
    readonly compact: ResponsiveValue<boolean> = { default: true, md: false };
}

async function render(host: Type<unknown> = RatingBadgeHostComponent): Promise<HTMLElement[]> {
    const fixture: ComponentFixture<unknown> = TestBed.createComponent(host);
    await fixture.whenStable();
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')];
}

// what screen readers read for the link: the alt of the logo, the label of the stars and the visible text they don't
// skip. Elements that only group others, like the stars and the count of a card, are read through their children.
function resolveAccessibleText(link: HTMLElement): string {
    return [...link.querySelectorAll<HTMLElement>('img, [role="img"], span:not([aria-hidden]):not([role]):not(:has(*))')]
        .filter(element => element.closest('[aria-hidden="true"]') == undefined)
        .map(element => element.getAttribute('alt') ?? element.getAttribute('aria-label') ?? element.textContent.trim())
        // an empty element, like the count of a badge without one, is nothing to read
        .filter(text => text !== '')
        .join(' ');
}

describe('RatingBadgeComponent', () => {
    test('stays the link it was given, which shows the logo of Google, the stars and the value', async () => {
        const [badge, sameTab] = await render();

        expect(badge?.getAttribute('href')).toBe('https://example.com/reviews');
        expect(badge?.querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml,/);
        expect(badge?.querySelector(':scope > span > span[aria-hidden="true"]')?.textContent.trim()).toBe('4.4');
        expect(resolveAccessibleText(badge ?? document.body)).toBe('Google 4.4 out of 5 stars (opens in a new tab)');
        // only a link with target="_blank" says it opens in a new tab
        expect(resolveAccessibleText(sameTab ?? document.body)).toBe('Google 3.0 out of 5 stars');
    });

    test('shows the logo the app provides', async () => {
        TestBed.configureTestingModule({ providers: [provideRatingBadgeConfig({ logo: { src: '/logos/reviews.svg', alt: 'Reviews' } })] });
        const [badge] = await render();

        expect(badge?.querySelector('img')?.getAttribute('src')).toBe('/logos/reviews.svg');
        expect(badge?.querySelector('img')?.getAttribute('alt')).toBe('Reviews');
    });

    test('shows the number of reviews of a compact pill or card below its stars, without the value', async () => {
        const [stacked, compactCard] = await render(RatingBadgeCompactHostComponent);
        const count: Element | null | undefined = stacked?.querySelector('.col-start-2');

        expect(stacked?.className).toContain('rounded-rating-badge');
        expect(count?.textContent.trim()).toBe('40 reviews');
        // in the second line, in the column of the stars, next to the logo, which fills the height of both
        expect(stacked?.querySelector('img')?.classList).toContain('row-span-2');
        expect(count?.previousElementSibling?.tagName).toBe('UI-RATING');
        // without the value, which screen readers read with the stars
        expect(stacked?.textContent).not.toContain('4.4');
        expect(resolveAccessibleText(stacked ?? document.body)).toBe('Google 4.4 out of 5 stars 40 reviews');
        // the same two lines in the outline of a card, flat on the surface
        expect(compactCard?.className).toContain('rounded-card');
        expect(compactCard?.querySelector(':scope > span')?.className).toContain('border-outline-variant');
        expect(compactCard?.querySelector('img')?.classList).toContain('row-span-2');
        expect(compactCard?.textContent).not.toContain('4.4');
    });

    test('shows the number of reviews, on a pill in brackets, and as a card the value large next to the stars', async () => {
        const [card, pill] = await render(RatingBadgeCountHostComponent);

        expect(card?.className).toContain('rounded-card');
        expect(card?.querySelector('.text-title')?.textContent.trim()).toBe('4.9');
        // the number of reviews styled like a link, like on a pill
        expect(card?.querySelector('.text-body-sm.underline')?.textContent.trim()).toBe('40 reviews');
        expect(resolveAccessibleText(card ?? document.body)).toBe('Google 4.9 out of 5 stars 40 reviews (opens in a new tab)');
        expect(pill?.className).toContain('rounded-rating-badge');
        // only the number in brackets behind the stars, like on Google, while screen readers read the whole label
        expect(pill?.querySelector('ui-rating + .underline')?.textContent.trim()).toBe('(1)');
        expect(resolveAccessibleText(pill ?? document.body)).toBe('Google 5.0 out of 5 stars 1 review');
    });

    test('is compact on a phone and a card from md on, one link that shows only one of them, when compact differs by width', async () => {
        const [badge] = await render(RatingBadgeResponsiveHostComponent);
        const [phone, wider] = [...badge?.querySelectorAll(':scope > span') ?? []];

        // the media queries of the classes show only one of them, which hides the other from screen readers as well
        expect(phone?.classList).toContain('md:hidden');
        expect(phone?.querySelector('img')?.classList).toContain('row-span-2');
        expect(phone?.textContent).not.toContain('4.4');
        expect(wider?.classList).toContain('max-md:hidden');
        expect(wider?.querySelector('.text-title')?.textContent.trim()).toBe('4.4');
        expect(badge?.className).toContain('rounded-card');
    });
});