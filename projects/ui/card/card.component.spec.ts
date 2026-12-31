import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { provideCardConfig } from './card-config.provider';
import { CardMediaComponent } from './card-media.component';
import { CardComponent } from './card.component';

@Component({
    selector: 'ui-card-host',
    template: `
        <ui-card><h2>Orders</h2><p>12 waiting to be shipped</p></ui-card>
        <ui-card variant="outlined"><p>Returns</p></ui-card>
        <ui-card variant="filled" bordered><p>Directions</p></ui-card>
    `,
    imports: [CardComponent]
})
class CardHostComponent {}

@Component({
    selector: 'ui-flush-card-host',
    template: '<ui-card flush><p class="p-4">Returns</p></ui-card>',
    imports: [CardComponent]
})
class FlushCardHostComponent {}

@Component({
    selector: 'ui-media-card-host',
    template: `
        <ui-card><ui-card-media class="h-52"><img src="website.svg" alt="A drawing of a website" /></ui-card-media><h2>Websites</h2></ui-card>
        <ui-card><div class="flex flex-col @xl:flex-row"><ui-card-media class="h-52 @xl:w-2/5" placement="start"><img src="shop.svg" alt="A drawing of a shop" /></ui-card-media><h2>Shops</h2></div></ui-card>
    `,
    imports: [CardComponent, CardMediaComponent]
})
class MediaCardHostComponent {}

async function render(): Promise<HTMLElement[]> {
    const fixture: ComponentFixture<CardHostComponent> = TestBed.createComponent(CardHostComponent);
    await fixture.whenStable();
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('ui-card'));
}

describe('CardComponent', () => {
    test('shows its content on a surface of its variant, elevated unless it says otherwise', async () => {
        const [elevated, outlined] = await render();

        expect(elevated?.querySelector('h2')?.textContent).toBe('Orders');
        expect(elevated?.textContent).toContain('12 waiting to be shipped');
        expect(elevated?.classList).toContain('shadow-1');
        expect(elevated?.classList).toContain('rounded-card');
        // a transparent border keeps its shape in forced colors mode
        expect(elevated?.classList).toContain('border-transparent');
        expect(outlined?.classList).toContain('border-outline-variant');
        expect(outlined?.classList).not.toContain('shadow-1');
    });

    test('draws a bordered filled card with the background of a filled one and the border of an outlined one', async () => {
        const [, , bordered] = await render();

        expect(bordered?.classList).toContain('bg-surface-container');
        expect(bordered?.classList).toContain('border-outline-variant');
        expect(bordered?.classList).not.toContain('border-transparent');
    });

    test('takes the variant the app provides', async () => {
        TestBed.configureTestingModule({ providers: [provideCardConfig({ variant: 'filled' })] });
        const [card, outlined] = await render();

        expect(card?.classList).toContain('bg-surface-container');
        expect(card?.classList).toContain('border-transparent');
        expect(outlined?.classList).toContain('border-outline-variant');
    });

    test('takes the border of filled cards the app provides', async () => {
        TestBed.configureTestingModule({ providers: [provideCardConfig({ variant: 'filled', bordered: true })] });
        const [card] = await render();

        expect(card?.classList).toContain('bg-surface-container');
        expect(card?.classList).toContain('border-outline-variant');
    });

    test('leaves the padding to its content when it is flush', async () => {
        const [padded] = await render();
        const fixture: ComponentFixture<FlushCardHostComponent> = TestBed.createComponent(FlushCardHostComponent);
        await fixture.whenStable();
        const flush: HTMLElement | null = (fixture.nativeElement as HTMLElement).querySelector('ui-card');

        expect(padded?.classList).toContain('p-4');
        expect(flush?.classList).not.toContain('p-4');
        expect(flush?.classList).toContain('shadow-1');
    });

    test('puts its media up to its edges, past the padding of the card, with the padding below it', async () => {
        const fixture: ComponentFixture<MediaCardHostComponent> = TestBed.createComponent(MediaCardHostComponent);
        await fixture.whenStable();
        const media: HTMLElement | null = (fixture.nativeElement as HTMLElement).querySelector('ui-card > ui-card-media');

        expect(media?.querySelector('img')?.alt).toBe('A drawing of a website');
        // the padding of the card, p-4 sm:p-6, the other way round
        expect(media?.classList).toContain('-mt-4');
        expect(media?.classList).toContain('-ms-4');
        expect(media?.classList).toContain('-me-4');
        expect(media?.classList).toContain('mb-4');
        expect(media?.classList).toContain('sm:-mt-6');
        expect(media?.classList).toContain('rounded-ss-card');
    });

    test('puts its media next to the content from the xl container width on, up to the start, top and bottom edges', async () => {
        const fixture: ComponentFixture<MediaCardHostComponent> = TestBed.createComponent(MediaCardHostComponent);
        await fixture.whenStable();
        const [top, start] = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('ui-card-media'));

        expect(start?.querySelector('img')?.alt).toBe('A drawing of a shop');
        // above the content in a narrow card, like the media at the top
        expect([...start?.classList ?? []]).toEqual(expect.arrayContaining(['-ms-4', '-mt-4', 'mb-4', 'rounded-ss-card', 'h-52', '@xl:w-2/5']));
        // next to it the bottom edge instead of the end, and the space to the content at its end
        expect([...start?.classList ?? []]).toEqual(expect.arrayContaining(['@xl:-mb-4', '@xl:sm:-mb-6', '@xl:me-4', '@xl:sm:me-6', '@xl:rounded-es-card', '@xl:rounded-se-none']));
        expect(top?.classList).not.toContain('@xl:-mb-4');
    });
});