import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { describe, expect, test } from 'vitest';

import { StepComponent } from './step.component';
import { StepperBeforeNext } from './stepper-before-next.type';
import { provideStepperConfig, STEPPER_CONFIG } from './stepper-config.provider';
import { StepperOrientation } from './stepper-orientation.type';
import { StepperComponent } from './stepper.component';

@Component({
    selector: 'ui-booking-host',
    template: `<ui-stepper finishLabel="Book now" [orientation]="orientation()" [linear]="linear()" [beforeNext]="beforeNext()"
        [(step)]="step" (finished)="finish()"><ui-step label="Dates"><ui-input-string label="Pick-up" [(value)]="pickUp" /></ui-step>
        <ui-step label="Car" [submitLabel]="carSubmitLabel()"><p>VW Golf</p></ui-step><ui-step label="Confirm"><p>Everything correct?</p></ui-step></ui-stepper>`,
    imports: [StepperComponent, StepComponent, InputStringComponent]
})
class BookingHostComponent {
    readonly step: WritableSignal<number> = signal(0);
    readonly beforeNext: WritableSignal<StepperBeforeNext | undefined> = signal(undefined);
    readonly pickUp: WritableSignal<string> = signal('');
    readonly orientation: WritableSignal<StepperOrientation> = signal('horizontal');
    readonly linear: WritableSignal<boolean> = signal(true);
    readonly carSubmitLabel: WritableSignal<string | undefined> = signal(undefined);
    finished: number = 0;

    finish(): void {
        this.finished++;
    }
}

@Component({
    selector: 'ui-sending-host',
    template: `<form><ui-stepper orientation="vertical" [buttons]="false" [reached]="ready()" [(step)]="step">
        <ui-step label="Certificate"><button type="button">Upload</button></ui-step><ui-step label="Test"><button type="button">Send as a test</button></ui-step>
        <ui-step label="Send"><button type="button">Send</button></ui-step></ui-stepper></form>`,
    imports: [StepperComponent, StepComponent]
})
class SendingHostComponent {
    readonly ready: WritableSignal<number> = signal(1);
    readonly step: WritableSignal<number> = signal(1);
}

@Component({
    selector: 'ui-own-form-host',
    template: `<ui-stepper [linear]="false" [(step)]="step" (finished)="finished = true"><ui-step label="Dates"><p>May 12</p></ui-step>
        <ui-step label="Upload" [form]="false"><form><input name="pin" required /></form></ui-step></ui-stepper>`,
    imports: [StepperComponent, StepComponent]
})
class OwnFormHostComponent {
    readonly step: WritableSignal<number> = signal(1);
    finished: boolean = false;
}

async function render(): Promise<[ComponentFixture<BookingHostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<BookingHostComponent> = TestBed.createComponent(BookingHostComponent);
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findShownPanel(root: HTMLElement): HTMLElement | undefined {
    return [...root.querySelectorAll<HTMLElement>('ui-form')].find(panel => !panel.hasAttribute('hidden'));
}

function findStepTexts(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ol > li')].map(step => step.textContent.replaceAll(/\s+/g, ' ').trim());
}

async function clickButton(fixture: ComponentFixture<BookingHostComponent>, root: HTMLElement, text: string): Promise<void> {
    const buttons: HTMLButtonElement[] = [...findShownPanel(root)?.querySelectorAll('button') ?? []];
    buttons.find(button => button.textContent.trim() === text)?.click();
    await fixture.whenStable();
}

// the stepper goes on after the promise of beforeNext, which no task of Angular waits for.
async function settle(fixture: ComponentFixture<BookingHostComponent>): Promise<void> {
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
}

async function fillInPickUp(fixture: ComponentFixture<BookingHostComponent>): Promise<void> {
    fixture.componentInstance.pickUp.set('May 12');
    await fixture.whenStable();
}

describe('StepperComponent', () => {
    test('lists its steps and shows the first one with its name as the heading, without a button back', async () => {
        const [, root] = await render();
        const steps: HTMLElement[] = [...root.querySelectorAll<HTMLElement>('ol > li')];

        expect(root.querySelector('ol')?.getAttribute('aria-label')).toBe('Steps');
        expect(findStepTexts(root)).toEqual(['1 Dates', '2 Car', '3 Confirm']);
        expect(steps.map(step => step.getAttribute('aria-current') ?? undefined)).toEqual(['step', undefined, undefined]);
        expect(root.textContent).toContain('Step 1 of 3');
        const panel: HTMLElement | undefined = findShownPanel(root);
        expect(panel?.querySelector('h2')?.textContent).toBe('Dates');
        expect(panel?.querySelector('input')).not.toBeNull();
        expect([...panel?.querySelectorAll('button') ?? []].map(button => button.textContent.trim())).toEqual(['Next']);
    });

    test('only goes on once the controls of the step are valid, and moves the focus to the heading of the next', async () => {
        const [fixture, root] = await render();

        await clickButton(fixture, root, 'Next');
        expect(fixture.componentInstance.step()).toBe(0);
        expect(findShownPanel(root)?.querySelector('input')
            ?.getAttribute('aria-invalid')).toBe('true');
        expect(document.activeElement).toBe(findShownPanel(root)?.querySelector('input'));

        await fillInPickUp(fixture);
        await clickButton(fixture, root, 'Next');
        expect(fixture.componentInstance.step()).toBe(1);
        expect(findShownPanel(root)?.querySelector('h2')?.textContent).toBe('Car');
        expect(document.activeElement).toBe(findShownPanel(root)?.querySelector('h2'));
        expect(findStepTexts(root)).toEqual(['Dates completed', '2 Car', '3 Confirm']);
        expect(root.textContent).toContain('Step 2 of 3');
        // the input of the first step keeps its value while it is hidden
        expect(root.querySelector('input')?.value).toBe('May 12');
    });

    test('goes back, and finishes on the last step with the label it was given', async () => {
        const [fixture, root] = await render();
        await fillInPickUp(fixture);
        await clickButton(fixture, root, 'Next');

        await clickButton(fixture, root, 'Back');
        expect(fixture.componentInstance.step()).toBe(0);
        expect(document.activeElement?.textContent).toBe('Dates');

        fixture.componentInstance.step.set(2);
        await fixture.whenStable();
        await clickButton(fixture, root, 'Book now');
        expect(fixture.componentInstance.step()).toBe(2);
        expect(fixture.componentInstance.finished).toBe(1);
    });

    test('says what the button of a step does with its submitLabel, in place of next or finish', async () => {
        const [fixture, root] = await render();
        fixture.componentInstance.carSubmitLabel.set('Reserve the car');
        fixture.componentInstance.step.set(1);
        await fixture.whenStable();

        await clickButton(fixture, root, 'Reserve the car');

        expect(fixture.componentInstance.step()).toBe(2);
        expect([...findShownPanel(root)?.querySelectorAll('button') ?? []].map(button => button.textContent.trim())).toEqual(['Back', 'Book now']);
    });

    test('waits for beforeNext once the step is valid, busy meanwhile, and stays on the step when it says no', async () => {
        const [fixture, root] = await render();
        const checkedSteps: number[] = [];
        let answer: (goesOn: boolean) => void = () => undefined;
        fixture.componentInstance.beforeNext.set(step => {
            checkedSteps.push(step);
            return new Promise<boolean>(resolve => answer = resolve);
        });
        await fillInPickUp(fixture);

        await clickButton(fixture, root, 'Next');
        const next: HTMLButtonElement | null | undefined = findShownPanel(root)?.querySelector('button[type="submit"]');
        expect(checkedSteps).toEqual([0]);
        expect(next?.getAttribute('aria-busy')).toBe('true');
        expect(next?.querySelector('[role="progressbar"]')?.getAttribute('aria-label')).toBe('Checking');
        // a second click while it runs is dropped
        await clickButton(fixture, root, 'Next');
        expect(checkedSteps).toEqual([0]);

        answer(false);
        await settle(fixture);
        expect(fixture.componentInstance.step()).toBe(0);
        expect(next?.hasAttribute('aria-busy')).toBe(false);

        await clickButton(fixture, root, 'Next');
        answer(true);
        await settle(fixture);
        expect(checkedSteps).toEqual([0, 0]);
        expect(fixture.componentInstance.step()).toBe(1);
    });

    test('shows why it stays on the step as the error of the button that goes on, when beforeNext says so, until the user tries again', async () => {
        const [fixture, root] = await render();
        let reason: string | boolean = 'The car was booked meanwhile.';
        fixture.componentInstance.beforeNext.set(() => reason);
        await fillInPickUp(fixture);

        await clickButton(fixture, root, 'Next');
        await settle(fixture);

        expect(fixture.componentInstance.step()).toBe(0);
        const next: HTMLButtonElement | null | undefined = findShownPanel(root)?.querySelector('button[type="submit"]');
        const error: HTMLElement | null = document.getElementById(next?.getAttribute('aria-describedby') ?? '');
        expect(error?.getAttribute('role')).toBe('alert');
        expect(error?.textContent.trim()).toBe('The car was booked meanwhile.');
        expect(next?.disabled).toBe(false);

        reason = true;
        await clickButton(fixture, root, 'Next');
        await settle(fixture);
        expect(fixture.componentInstance.step()).toBe(1);
        expect([...root.querySelectorAll('[role="alert"]')].map(alert => alert.textContent.trim()).join('')).toBe('');
    });

    test('lets the user go back to a done step by its name when it isn\'t linear', async () => {
        const [fixture, root] = await render();
        fixture.componentInstance.step.set(2);
        await fixture.whenStable();
        expect(root.querySelector('ol button')).toBeNull();

        fixture.componentInstance.linear.set(false);
        await fixture.whenStable();
        const buttons: HTMLButtonElement[] = [...root.querySelectorAll<HTMLButtonElement>('ol button')];
        expect(buttons.map(button => button.textContent.trim())).toEqual(['Dates completed', 'Car completed']);

        buttons[1]?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.step()).toBe(1);
        expect(document.activeElement?.textContent).toBe('Car');
    });

    test('goes on to a step the user reached by its name, through each step in between like next, and stops at the first that isn\'t valid', async () => {
        const [fixture, root] = await render();
        const checkedSteps: number[] = [];
        fixture.componentInstance.linear.set(false);
        fixture.componentInstance.beforeNext.set(step => {
            checkedSteps.push(step);
            return true;
        });
        await fillInPickUp(fixture);
        await clickButton(fixture, root, 'Next');
        await settle(fixture);
        await clickButton(fixture, root, 'Next');
        await settle(fixture);
        root.querySelector<HTMLButtonElement>('ui-stepper-header button')?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.step()).toBe(0);
        // the steps after it stay buttons, the user reached them already
        expect([...root.querySelectorAll('ol button')].map(button => button.textContent.replaceAll(/\s+/g, ' ').trim()))
            .toEqual(['2 Car', '3 Confirm']);
        // set apart from the steps the user didn't reach by the color, not filled like a done one
        expect([...root.querySelectorAll('ui-stepper-marker')].map(marker => marker.classList.contains('text-primary')))
            .toEqual([false, true, true]);

        fixture.componentInstance.pickUp.set('');
        await fixture.whenStable();
        const confirm: HTMLButtonElement | undefined = [...root.querySelectorAll<HTMLButtonElement>('ol button')].at(-1);
        confirm?.click();
        await settle(fixture);
        expect(fixture.componentInstance.step()).toBe(0);
        expect(document.activeElement).toBe(findShownPanel(root)?.querySelector('input'));

        checkedSteps.length = 0;
        await fillInPickUp(fixture);
        confirm?.click();
        await settle(fixture);
        await settle(fixture);
        expect(checkedSteps).toEqual([0, 1]);
        expect(fixture.componentInstance.step()).toBe(2);
        expect(fixture.componentInstance.finished).toBe(0);
    });

    test('stops on the way to a step the user clicked where beforeNext says no', async () => {
        const [fixture, root] = await render();
        fixture.componentInstance.linear.set(false);
        await fillInPickUp(fixture);
        fixture.componentInstance.step.set(2);
        await fixture.whenStable();
        fixture.componentInstance.step.set(0);
        fixture.componentInstance.beforeNext.set(step => step === 1 ? 'The car was booked meanwhile.' : true);
        await fixture.whenStable();

        [...root.querySelectorAll<HTMLButtonElement>('ol button')].at(-1)?.click();
        await settle(fixture);
        await settle(fixture);

        expect(fixture.componentInstance.step()).toBe(1);
        expect(root.textContent).toContain('The car was booked meanwhile.');
    });

    test('isn\'t linear by default', () => {
        expect(TestBed.inject(STEPPER_CONFIG).linear).toBe(false);
    });

    test('shows the content of the current step below its name when vertical, with the texts of the config', async () => {
        TestBed.configureTestingModule({ providers: [provideStepperConfig({ label: 'Schritte', nextLabel: 'Weiter', headingLevel: 3 })] });
        const [fixture, root] = await render();
        fixture.componentInstance.orientation.set('vertical');
        await fixture.whenStable();

        const first: HTMLElement | null = root.querySelector('ol > li');
        expect(root.querySelector('ol')?.getAttribute('aria-label')).toBe('Schritte');
        expect(first?.querySelector('h3')?.textContent).toBe('Dates');
        expect(first?.querySelector('ui-form:not([hidden]) input')).not.toBeNull();
        expect(root.textContent).not.toContain('Step 1 of 3');
        expect(findShownPanel(root)?.querySelector('h3')).toBeNull();
        expect(findShownPanel(root)?.querySelector('button')?.textContent.trim()).toBe('Weiter');
    });

    test('shows only the content of the current step without buttons, inside a form of the app, as the app moves it on', async () => {
        const fixture: ComponentFixture<SendingHostComponent> = TestBed.createComponent(SendingHostComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        const findShownButtons: () => string[] = () => [...root.querySelectorAll<HTMLElement>('ol > li > div:last-child > ui-stepper-panel > div')]
            .filter(panel => !panel.hasAttribute('hidden'))
            .flatMap(panel => [...panel.querySelectorAll('button')].map(button => button.textContent.trim()));

        // the form of the app is the only one, and no button back or on
        expect(root.querySelectorAll('form')).toHaveLength(1);
        expect(findShownButtons()).toEqual(['Send as a test']);
        expect(root.querySelector('li[aria-current="step"]')?.textContent).toContain('Test');

        fixture.componentInstance.step.set(2);
        fixture.componentInstance.ready.set(2);
        await fixture.whenStable();
        expect(findShownButtons()).toEqual(['Send']);
        // the focus stays where it is, as the user didn't move
        expect(document.activeElement).toBe(document.body);

        // unless it was in the step the app moved on from, like on the button that saved something, which hides: the
        // heading of the step that shows takes it
        fixture.componentInstance.step.set(1);
        await fixture.whenStable();
        expect(document.activeElement).toBe(document.body);
        [...root.querySelectorAll('button')].find(button => button.textContent.trim() === 'Send as a test')?.focus();
        fixture.componentInstance.step.set(2);
        await fixture.whenStable();
        expect(document.activeElement?.textContent.trim()).toBe('Send');
    });

    test('goes to a done step by its name without buttons, and on to a step up to the one the app says is reached, without checks', async () => {
        const fixture: ComponentFixture<SendingHostComponent> = TestBed.createComponent(SendingHostComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        const findNames: () => string[] = () => [...root.querySelectorAll('ui-stepper-header button')]
            .map(button => button.textContent.replaceAll(/\s+/g, ' ').trim());

        expect(findNames()).toEqual(['Certificate completed']);
        root.querySelector<HTMLButtonElement>('ui-stepper-header button')?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.step()).toBe(0);
        expect(document.activeElement?.textContent).toBe('Certificate');
        // the test is reached, sending isn't, though the user saw it before
        expect(findNames()).toEqual(['2 Test']);

        root.querySelector<HTMLButtonElement>('ui-stepper-header button')?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.step()).toBe(1);
        expect(document.activeElement?.textContent).toBe('Test');
    });

    test('lets the user go on by name only as far as the app says, though they went further before', async () => {
        const fixture: ComponentFixture<SendingHostComponent> = TestBed.createComponent(SendingHostComponent);
        fixture.componentInstance.step.set(2);
        fixture.componentInstance.ready.set(2);
        await fixture.whenStable();
        fixture.componentInstance.step.set(1);
        fixture.componentInstance.ready.set(1);
        await fixture.whenStable();

        const names: string[] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ui-stepper-header button')]
            .map(button => button.textContent.replaceAll(/\s+/g, ' ').trim());
        expect(names).toEqual(['Certificate completed']);
    });

    test('keeps a step without a form free for a form of its own, and finishes from it without checking that form', async () => {
        const fixture: ComponentFixture<OwnFormHostComponent> = TestBed.createComponent(OwnFormHostComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        const panel: HTMLElement | null = root.querySelectorAll<HTMLElement>('ui-stepper-panel').item(1);

        // the form of the step is the one of the app, not nested in one of the stepper
        expect(panel.querySelectorAll('form')).toHaveLength(1);
        expect(panel.querySelector('form')?.parentElement?.closest('form')).toBeNull();
        const finish: HTMLButtonElement | undefined = [...panel.querySelectorAll('button')].find(button => button.textContent.trim() === 'Finish');
        expect(finish?.type).toBe('button');

        finish?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.finished).toBe(true);
        // its name goes back to the first, and on again by name, without checking either
        root.querySelector<HTMLButtonElement>('ui-stepper-header button')?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.step()).toBe(0);
    });
});