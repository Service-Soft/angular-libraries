import { Component, inject, Injector, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityClass, EntityUtilities, Property } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { FormComponent } from '@service-soft/ui/form';
import { describe, expect, test } from 'vitest';
import { ValidationProblem } from 'zibri-contract';

enum Plan {
    BASIC = 'basic',
    PRO = 'pro',
    TEAM = 'team'
}

enum Priority {
    LOW = 1,
    HIGH = 2
}

class Subscription {
    @Property.string({
        displayName: 'Plan',
        description: 'You can change it any time',
        enum: Plan,
        // a member without a label shows its value
        enumLabels: { [Plan.BASIC]: 'Basic', [Plan.PRO]: 'Professional' },
        displayStyle: 'cards'
    })
    plan!: Plan;

    // a member of a number enum without a label shows its name
    @Property.number({ displayName: 'Priority', enum: Priority, enumLabels: { [Priority.HIGH]: 'Urgent' }, displayStyle: 'segmented', required: false })
    priority?: Priority;
}

@Component({
    selector: 'ngx-host',
    template: `
        <ui-form (submit)="submits.set(submits() + 1)">
            <ngx-entity-form [entity]="entity" [problems]="problems()" [(value)]="value" /><button type="submit">Save</button>
        </ui-form>
    `,
    imports: [FormComponent, EntityFormComponent]
})
class HostComponent {
    readonly entity: EntityClass<Subscription> = Subscription;
    readonly value: WritableSignal<Partial<Subscription>> = signal(EntityUtilities.resolveDefaults(Subscription, inject(Injector)));
    readonly problems: WritableSignal<ValidationProblem[]> = signal([]);
    readonly submits: WritableSignal<number> = signal(0);
}

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    // the fields load their components first.
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findFieldset(root: HTMLElement, legend: string): HTMLFieldSetElement {
    const fieldset: HTMLFieldSetElement | undefined = [...root.querySelectorAll('fieldset')]
        .find(candidate => candidate.querySelector('legend')?.textContent.trim().startsWith(legend) === true);
    if (fieldset == undefined) {
        throw new Error(`No fieldset with the legend "${legend}".`);
    }
    return fieldset;
}

function findRadios(fieldset: HTMLFieldSetElement): HTMLInputElement[] {
    return [...fieldset.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
}

function findText(ids: string | null): string | undefined {
    return ids?.split(' ').map(id => document.getElementById(id)?.textContent.trim())
        .join(' ');
}

describe('EntityCardsFieldComponent', () => {
    test('shows the members of an enum with the display style cards as cards, named by their labels', async () => {
        const [, root] = await render();
        const plan: HTMLFieldSetElement = findFieldset(root, 'Plan');
        const radios: HTMLInputElement[] = findRadios(plan);

        expect(root.querySelector('select')).toBeNull();
        expect(findText(plan.getAttribute('aria-labelledby'))).toBe('Plan *');
        expect(findText(plan.getAttribute('aria-describedby'))).toBe('You can change it any time');
        expect(radios.map(radio => findText(radio.getAttribute('aria-labelledby')))).toEqual(['Basic', 'Professional', 'team']);
        // cards show their radio buttons, segments hide them
        expect(radios.some(radio => radio.classList.contains('sr-only'))).toBe(false);
        expect(radios.every(radio => radio.name === 'plan')).toBe(true);
    });

    test('shows the members of a number enum with the display style segmented as segments', async () => {
        const [, root] = await render();
        const priority: HTMLFieldSetElement = findFieldset(root, 'Priority');
        const radios: HTMLInputElement[] = findRadios(priority);

        expect(priority.querySelector('legend')?.textContent).toBe('Priority');
        expect(radios.map(radio => radio.closest('label')?.textContent.trim())).toEqual(['LOW', 'Urgent']);
        expect(radios.every(radio => radio.classList.contains('sr-only') && radio.name === 'priority')).toBe(true);
    });

    test('sets the value of the chosen member in the entity, and checks the member of a value set from outside', async () => {
        const [fixture, root] = await render();
        const plans: HTMLInputElement[] = findRadios(findFieldset(root, 'Plan'));
        const priorities: HTMLInputElement[] = findRadios(findFieldset(root, 'Priority'));

        plans[1]?.click();
        priorities[1]?.click();
        await fixture.whenStable();
        // the number of a number enum, not the text of its radio button
        expect(fixture.componentInstance.value()).toEqual({ plan: Plan.PRO, priority: Priority.HIGH });
        expect(plans.map(radio => radio.checked)).toEqual([false, true, false]);
        expect(priorities[1]?.closest('label')?.dataset['selected']).toBe('true');

        fixture.componentInstance.value.set({ plan: Plan.TEAM, priority: Priority.LOW });
        await fixture.whenStable();
        expect(plans.map(radio => radio.checked)).toEqual([false, false, true]);
        expect(priorities.map(radio => radio.checked)).toEqual([true, false]);
    });

    test('needs a member of a required property before the form submits, and shows its error until one is chosen', async () => {
        const [fixture, root] = await render();
        const plan: HTMLFieldSetElement = findFieldset(root, 'Plan');
        const plans: HTMLInputElement[] = findRadios(plan);
        expect(plans.every(radio => radio.required)).toBe(true);
        expect(findRadios(findFieldset(root, 'Priority')).some(radio => radio.required)).toBe(false);

        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(0);
        expect(plans[0]?.getAttribute('aria-invalid')).toBe('true');
        expect(findText(plan.getAttribute('aria-describedby'))).toContain('This field is required.');

        plans[2]?.click();
        await fixture.whenStable();
        expect(plans[0]?.hasAttribute('aria-invalid')).toBe(false);
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(1);
        expect(fixture.componentInstance.value()).toEqual({ plan: Plan.TEAM });
    });

    test('shows the problem the server found right away, until another member is chosen', async () => {
        const [fixture, root] = await render();
        const plan: HTMLFieldSetElement = findFieldset(root, 'Plan');
        const plans: HTMLInputElement[] = findRadios(plan);
        plans[0]?.click();
        await fixture.whenStable();

        fixture.componentInstance.problems.set([{ key: 'plan', code: 'unavailable', message: 'This plan is sold out.' }]);
        await fixture.whenStable();
        expect(plans[0]?.getAttribute('aria-invalid')).toBe('true');
        expect(findText(plan.getAttribute('aria-describedby'))).toContain('This plan is sold out.');
        expect(plans[0]?.validity.valid).toBe(false);

        plans[1]?.click();
        await fixture.whenStable();
        expect(plans[0]?.validity.valid).toBe(true);
        expect(plans[0]?.hasAttribute('aria-invalid')).toBe(false);
    });

    test('is a group of focusable native radio buttons, which shows its error once the keyboard leaves it', async () => {
        const [fixture, root] = await render();
        const plan: HTMLFieldSetElement = findFieldset(root, 'Plan');
        const plans: HTMLInputElement[] = findRadios(plan);
        // one name makes them one group, which the browser moves through with the arrow keys
        expect(new Set(plans.map(radio => radio.name)).size).toBe(1);
        expect(plans.every(radio => !radio.disabled && radio.tabIndex === 0)).toBe(true);

        plans[0]?.focus();
        expect(document.activeElement).toBe(plans[0]);
        expect(plans[0]?.hasAttribute('aria-invalid')).toBe(false);

        plans[0]?.blur();
        await fixture.whenStable();
        expect(plans[0]?.getAttribute('aria-invalid')).toBe('true');
        expect(findText(plan.getAttribute('aria-describedby'))).toContain('This field is required.');
    });
});