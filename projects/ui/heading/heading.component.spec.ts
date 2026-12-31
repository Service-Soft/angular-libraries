import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { HeadingLevel } from './heading-level.type';
import { HeadingSize } from './heading-size.type';
import { HeadingComponent } from './heading.component';

@Component({
    selector: 'ui-heading-host',
    template: '<ui-heading id="prices" class="text-on-surface" [level]="level()" [size]="size()">Our <a href="/prices">prices</a></ui-heading>',
    imports: [HeadingComponent]
})
class HeadingHostComponent {
    readonly level: WritableSignal<HeadingLevel> = signal(2);
    readonly size: WritableSignal<HeadingSize | undefined> = signal(undefined);
}

describe('HeadingComponent', () => {
    test('renders a native heading of every level around its content, and keeps the attributes on its own element', async () => {
        const fixture: ComponentFixture<HeadingHostComponent> = TestBed.createComponent(HeadingHostComponent);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        const levels: HeadingLevel[] = [1, 2, 3, 4, 5, 6];

        for (const level of levels) {
            fixture.componentInstance.level.set(level);
            await fixture.whenStable();
            const headings: Element[] = [...root.querySelectorAll('h1, h2, h3, h4, h5, h6')];
            expect(headings.map(heading => [heading.tagName, heading.textContent])).toEqual([[`H${level}`, 'Our prices']]);
            // the content is projected once, with its elements, like a link
            expect(headings[0]?.querySelector('a')?.getAttribute('href')).toBe('/prices');
        }
        expect(root.querySelectorAll('a').length).toBe(1);
        // an aria-labelledby can point to its own element, whose text is the one of the heading
        expect(root.querySelector('ui-heading')?.id).toBe('prices');
        // the classes of the page stay next to its own
        expect(root.querySelector('ui-heading')?.classList).toContain('text-on-surface');
    });

    test('looks like a heading of its level, unless its size says otherwise', async () => {
        const fixture: ComponentFixture<HeadingHostComponent> = TestBed.createComponent(HeadingHostComponent);
        const heading: () => string = () => (fixture.nativeElement as HTMLElement).querySelector('ui-heading')?.className ?? '';
        const sizes: [HeadingLevel, string][] = [[1, 'text-headline'], [2, 'text-title'], [3, 'text-label-lg'], [6, 'text-label-lg']];

        for (const [level, size] of sizes) {
            fixture.componentInstance.level.set(level);
            await fixture.whenStable();
            expect(heading()).toContain(size);
            expect(heading()).toContain('font-heading');
        }
        // below a title, a heading has the weight of one
        expect(heading()).toContain('font-semibold');

        fixture.componentInstance.size.set('title');
        await fixture.whenStable();
        expect(heading()).toContain('text-title');
        expect(heading()).not.toContain('text-label-lg');
        expect(heading()).toContain('text-on-surface');
    });
});