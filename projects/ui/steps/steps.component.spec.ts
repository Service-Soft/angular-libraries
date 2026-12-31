import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { StepMediaComponent } from './step-media.component';
import { StepComponent } from './step.component';
import { provideStepsConfig } from './steps-config.provider';
import { StepsComponent } from './steps.component';

@Component({
    selector: 'ui-steps-host',
    template: `
        <ui-steps><ui-step heading="Sign up"><p>Online or in the office.</p></ui-step><ui-step heading="Try it" />
            @if (third()) {<ui-step heading="Join" />}</ui-steps>
    `,
    imports: [StepsComponent, StepComponent]
})
class StepsHostComponent {
    readonly third: WritableSignal<boolean> = signal(true);
}

@Component({
    selector: 'ui-media-steps-host',
    template: `
        <ui-steps><ui-step heading="Sign up"><ui-step-media><img src="form.svg" alt="A form" /></ui-step-media><p>Online or in the office.</p></ui-step></ui-steps>
    `,
    imports: [StepsComponent, StepComponent, StepMediaComponent]
})
class MediaStepsHostComponent {}

async function render(): Promise<[ComponentFixture<StepsHostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<StepsHostComponent> = TestBed.createComponent(StepsHostComponent);
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

// the number each step shows, which screen readers skip.
function getNumbers(root: HTMLElement): (string | undefined)[] {
    return [...root.querySelectorAll('ui-step')].map(step => step.querySelector('[aria-hidden="true"]')?.textContent.trim());
}

describe('StepsComponent', () => {
    test('is an ordered list of the steps, numbered in their order, with their heading and text', async () => {
        const [, root] = await render();
        const list: HTMLElement | null = root.querySelector('ol');
        const steps: Element[] = [...root.querySelectorAll('ui-step')];

        expect(list?.getAttribute('role')).toBe('list');
        expect(steps.map(step => [step.parentElement, step.getAttribute('role')])).toEqual(steps.map(() => [list, 'listitem']));
        expect(getNumbers(root)).toEqual(['1', '2', '3']);
        expect(steps[0].querySelector('p')?.textContent).toBe('Sign up');
        expect(steps[0].textContent).toContain('Online or in the office.');
    });

    test('numbers the steps again when one is removed', async () => {
        const [fixture, root] = await render();
        fixture.componentInstance.third.set(false);
        await fixture.whenStable();

        expect(getNumbers(root)).toEqual(['1', '2']);
    });

    test('stands next to each other from the breakpoint of the list on, with the orientation the app provides', async () => {
        TestBed.configureTestingModule({ providers: [provideStepsConfig({ orientation: 'horizontal' })] });
        const [, root] = await render();

        expect(root.querySelector('ol')?.classList).toContain('@3xl:grid-flow-col');
        expect(root.querySelector('ui-step')?.classList).toContain('@3xl:grid-cols-1');
        // a step as high as the highest one of the row keeps its marker at the top, level with the others
        expect(root.querySelector('ui-step')?.classList).toContain('content-start');
    });

    test('shows the media of a step below its heading, beside the line to the next step rather than across it', async () => {
        TestBed.configureTestingModule({ providers: [provideStepsConfig({ orientation: 'horizontal' })] });
        const fixture: ComponentFixture<MediaStepsHostComponent> = TestBed.createComponent(MediaStepsHostComponent);
        await fixture.whenStable();
        const step: HTMLElement | null = (fixture.nativeElement as HTMLElement).querySelector('ui-step');
        const media: HTMLElement | null | undefined = step?.querySelector('ui-step-media');
        const marker: Element | null | undefined = step?.firstElementChild;

        expect(media?.querySelector('img')?.alt).toBe('A form');
        // in the column of the text, in the row after the heading, while the line spans the column of the number
        expect(media?.previousElementSibling?.textContent).toBe('Sign up');
        expect(media?.classList).toContain('col-2');
        expect(media?.classList).toContain('row-2');
        expect(marker?.classList).toContain('row-span-3');
        expect(marker?.lastElementChild?.classList).toContain('grow');
        // next to each other, at the top, above the number
        expect(media?.classList).toContain('@3xl:row-1');
        expect(marker?.classList).toContain('@3xl:row-2');
        expect(step?.textContent).toContain('Online or in the office.');
    });

    test('is a card for each step with variant cards, its number tinted at the top, without a line', async () => {
        TestBed.configureTestingModule({ providers: [provideStepsConfig({ orientation: 'horizontal', variant: 'cards' })] });
        const fixture: ComponentFixture<MediaStepsHostComponent> = TestBed.createComponent(MediaStepsHostComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        const step: HTMLElement | null = root.querySelector('ui-step');
        const marker: Element | null | undefined = step?.firstElementChild;

        // still an ordered list, the cards next to each other from the breakpoint of the list on, apart from each other
        expect(root.querySelector('ol')?.classList).toContain('@3xl:grid-flow-col');
        expect(root.querySelector('ol')?.classList).toContain('gap-4');
        expect(step?.getAttribute('role')).toBe('listitem');
        expect(step?.classList).toContain('border-outline-variant');
        expect(step?.classList).toContain('rounded-card');
        // one column at every width: the media, the number, the heading and the text
        expect(step?.querySelector('ui-step-media')?.classList).toContain('row-1');
        expect(marker?.classList).toContain('row-2');
        expect(step?.querySelector('p')?.classList).toContain('row-3');
        expect(marker?.firstElementChild?.classList).toContain('bg-primary-tint');
        expect(marker?.firstElementChild?.textContent).toBe('1');
        expect(marker?.lastElementChild?.classList).toContain('hidden');
    });
});