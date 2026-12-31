import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeadingLevel } from '@service-soft/ui/heading';
import { describe, expect, test } from 'vitest';

import { SectionActionsComponent } from './section-actions.component';
import { SectionBackground } from './section-background.type';
import { provideSectionConfig } from './section-config.provider';
import { SectionEndComponent } from './section-end.component';
import { SectionSemanticHeading } from './section-semantic-heading.type';
import { SectionComponent } from './section.component';

@Component({
    selector: 'ui-section-host',
    template: `
        <ui-section sectionId="prices" heading="Prices" eyebrow="Membership" lead="One fee for every department." [level]="level()"
            [background]="background()"><p>From 10 € a month.</p></ui-section>
    `,
    imports: [SectionComponent]
})
class SectionHostComponent {
    readonly level: WritableSignal<HeadingLevel> = signal(2);

    readonly background: WritableSignal<SectionBackground> = signal('surface');
}

@Component({
    selector: 'ui-plain-section-host',
    template: '<ui-section><p>Only content.</p></ui-section><ui-section heading="Intro" /><ui-section heading="Intro" />',
    imports: [SectionComponent]
})
class PlainSectionHostComponent {}

@Component({
    selector: 'ui-compact-section-host',
    template: '<ui-section><p>Usual space.</p></ui-section><ui-section compact><p>Half the space.</p></ui-section>',
    imports: [SectionComponent]
})
class CompactSectionHostComponent {}

@Component({
    selector: 'ui-section-with-end-host',
    template: `
        <ui-section compact><ui-section-end><nav aria-label="Club">Tabs</nav></ui-section-end><p>Content.</p></ui-section>
    `,
    imports: [SectionComponent, SectionEndComponent]
})
class SectionWithEndHostComponent {}

@Component({
    selector: 'ui-section-with-separated-end-host',
    template: `
        <ui-section><p>Content.</p><ui-section-end [border]="border()" [shadow]="shadow()"><nav aria-label="Club">Tabs</nav></ui-section-end></ui-section>
    `,
    imports: [SectionComponent, SectionEndComponent]
})
class SectionWithSeparatedEndHostComponent {
    readonly border: WritableSignal<boolean> = signal(true);
    readonly shadow: WritableSignal<boolean> = signal(false);
}

@Component({
    selector: 'ui-section-with-actions-host',
    template: `
        <ui-section heading="Treatments" eyebrow="What we do"><ui-section-actions><a href="/treatments">All treatments</a></ui-section-actions>
            <p>Content.</p></ui-section>
    `,
    imports: [SectionComponent, SectionActionsComponent]
})
class SectionWithActionsHostComponent {}

@Component({
    selector: 'ui-section-semantic-heading-host',
    template: `
        <ui-section sectionId="intro" heading="What can we do for you?" eyebrow="Treatments" [level]="1" [semanticHeading]="semanticHeading()" />
    `,
    imports: [SectionComponent]
})
class SectionSemanticHeadingHostComponent {
    readonly semanticHeading: WritableSignal<SectionSemanticHeading> = signal('eyebrow');
}

async function render<T>(component: new () => T): Promise<[ComponentFixture<T>, HTMLElement]> {
    const fixture: ComponentFixture<T> = TestBed.createComponent(component);
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

describe('SectionComponent', () => {
    test('is a section named by its heading, with the eyebrow above and the lead below it, and its id for anchors', async () => {
        const [, root] = await render(SectionHostComponent);
        const section: HTMLElement | null = root.querySelector('section');

        expect(section?.id).toBe('prices');
        // the id stays on the section, not on the component's own element as well
        expect(root.querySelector('ui-section')?.hasAttribute('id')).toBe(false);
        expect(root.querySelector('h2')?.textContent.trim()).toBe('Prices');
        expect(section?.getAttribute('aria-labelledby')).toBe('prices-heading');
        expect(root.querySelector('#prices-heading')?.textContent.trim()).toBe('Prices');
        expect(root.querySelector('hgroup p')?.textContent.trim()).toBe('Membership');
        expect(root.querySelector('hgroup')?.nextElementSibling?.textContent.trim()).toBe('One fee for every department.');
        expect(section?.textContent).toContain('From 10 € a month.');
    });

    test('renders the heading in its level and the background as a colored surface', async () => {
        const [fixture, root] = await render(SectionHostComponent);
        fixture.componentInstance.level.set(1);
        fixture.componentInstance.background.set('primary');
        await fixture.whenStable();

        expect(root.querySelector('h2')).toBeNull();
        expect(root.querySelector('h1')?.textContent.trim()).toBe('Prices');
        expect(root.querySelector('#prices-heading')?.classList).toContain('text-display');
        expect(root.querySelector('section')?.classList).toContain('surface-primary');
    });

    test('has no heading and no name without a heading, and generates distinct ids without a sectionId', async () => {
        const [, root] = await render(PlainSectionHostComponent);
        const [plain, first, second] = [...root.querySelectorAll('section')];

        expect(plain.querySelector('hgroup')).toBeNull();
        expect(plain.hasAttribute('aria-labelledby')).toBe(false);
        expect(plain.hasAttribute('id')).toBe(false);
        expect(first.getAttribute('aria-labelledby')).not.toBe(second.getAttribute('aria-labelledby'));
        expect(first.querySelector(`#${first.getAttribute('aria-labelledby')}`)?.textContent.trim()).toBe('Intro');
    });

    test('has the usual space above and below it, or about half of it compact', async () => {
        const [, root] = await render(CompactSectionHostComponent);
        const [regular, compact] = [...root.querySelectorAll('section')];

        expect(regular?.classList).toContain('py-section-padding');
        expect(compact?.classList).toContain('py-section-padding-compact');
        expect(compact?.classList).not.toContain('py-section-padding');
    });

    test('puts its end below its content, on its bottom edge without space below it', async () => {
        const [, root] = await render(SectionWithEndHostComponent);
        const section: HTMLElement | null = root.querySelector('section');

        // below the content, though it comes first inside the section
        expect(root.querySelector('p')?.nextElementSibling?.tagName).toBe('UI-SECTION-END');
        expect(section?.classList).toContain('pt-section-padding-compact');
        expect(section?.classList).not.toContain('py-section-padding-compact');
    });

    test('separates itself from the next section by a line or a shadow of its end, or both', async () => {
        const [fixture, root] = await render(SectionWithSeparatedEndHostComponent);
        const section: HTMLElement | null = root.querySelector('section');
        const end: HTMLElement | null = root.querySelector('ui-section-end');

        expect(section?.classList).toContain('border-b');
        expect(section?.classList).not.toContain('shadow-section-end');
        // the folder tabs inside take the line from it
        expect(end?.dataset['border']).toBe('true');
        expect(end?.classList).toContain('-mb-px');

        fixture.componentInstance.border.set(false);
        fixture.componentInstance.shadow.set(true);
        await fixture.whenStable();

        expect(section?.classList).not.toContain('border-b');
        expect(section?.classList).toContain('shadow-section-end');
        expect(end?.dataset['border']).toBeUndefined();
        expect(end?.dataset['shadow']).toBe('true');
        expect(end?.classList).not.toContain('-mb-px');
    });

    test('separates the end from the next section as the app provides', async () => {
        TestBed.configureTestingModule({ providers: [provideSectionConfig({ endBorder: true, endShadow: true })] });
        const [, root] = await render(SectionWithEndHostComponent);

        expect(root.querySelector('section')?.classList).toContain('border-b');
        expect(root.querySelector('section')?.classList).toContain('shadow-section-end');
    });

    test('puts its actions at the end of the header, after the heading and its lead, and leaves them room', async () => {
        const [, root] = await render(SectionWithActionsHostComponent);
        const header: Element | null | undefined = root.querySelector('hgroup')?.parentElement?.parentElement;

        expect(header?.lastElementChild?.tagName).toBe('UI-SECTION-ACTIONS');
        expect(header?.querySelector('ui-section-actions a')?.textContent.trim()).toBe('All treatments');
        expect(header?.classList).toContain('justify-between');
        expect(root.querySelector('hgroup')?.parentElement?.classList).toContain('max-w-2xl');
        // the content stays below the header
        expect(header?.nextElementSibling?.textContent.trim()).toBe('Content.');
    });

    test('makes the eyebrow its heading, or none of its texts, where the large text only looks like one', async () => {
        const [fixture, root] = await render(SectionSemanticHeadingHostComponent);
        const section: HTMLElement | null = root.querySelector('section');

        expect(root.querySelector('h1')?.textContent.trim()).toBe('Treatments');
        expect(root.querySelector('#intro-heading h1')).not.toBeNull();
        expect(section?.getAttribute('aria-labelledby')).toBe('intro-heading');
        expect(root.querySelector('hgroup > p')?.textContent.trim()).toBe('What can we do for you?');
        expect(root.querySelector('hgroup > p')?.classList).toContain('text-display');

        fixture.componentInstance.semanticHeading.set('none');
        await fixture.whenStable();
        expect(root.querySelector('h1, h2, h3, h4, h5, h6, hgroup')).toBeNull();
        // the large text still names the section
        expect(root.querySelector('#intro-heading')?.textContent.trim()).toBe('What can we do for you?');
        expect(root.querySelector('#intro-heading')?.tagName).toBe('P');
    });

    test('takes the level, the background and the alignment the app provides', async () => {
        TestBed.configureTestingModule({ providers: [provideSectionConfig({ level: 3, background: 'surface-container', align: 'center' })] });
        const [, root] = await render(PlainSectionHostComponent);

        expect(root.querySelector('h3')?.textContent.trim()).toBe('Intro');
        expect(root.querySelector('section')?.classList).toContain('bg-surface-container');
        expect(root.querySelector('hgroup')?.parentElement?.classList).toContain('text-center');
    });
});