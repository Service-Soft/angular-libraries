import { Component, input, InputSignal, LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { provideChangesConfig } from './changes-config.provider';
import { ChangesComponent } from './changes.component';
import { ValueChange } from './value-change.model';

const CHANGES: ValueChange[] = [
    { key: 'status', previousValue: 'open', newValue: 'done' },
    { key: 'dueAt', previousValue: '2026-10-12T14:30:00', newValue: undefined },
    { key: 'labels', previousValue: ['a'], newValue: ['a', 'b'] }
];

@Component({
    selector: 'ngx-host',
    template: '<ngx-changes [changes]="changes()" />',
    imports: [ChangesComponent]
})
class HostComponent {
    readonly changes: InputSignal<ValueChange[]> = input(CHANGES);
}

async function render(changes?: ValueChange[]): Promise<HTMLElement> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    if (changes != undefined) {
        fixture.componentRef.setInput('changes', changes);
    }
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
}

function getValues(root: HTMLElement): string[] {
    return [...root.querySelectorAll('pre')].map(pre => pre.textContent);
}

describe('ChangesComponent', () => {
    test('shows each value before and after, formatted like the change sets', async () => {
        const root: HTMLElement = await render();

        expect([...root.querySelectorAll('thead th')].map(header => header.textContent.trim())).toEqual(['Property', 'Previous value', 'New value']);
        expect([...root.querySelectorAll('tbody th[scope="row"]')].map(key => key.textContent.trim())).toEqual(['status', 'dueAt', 'labels']);
        expect(getValues(root)).toEqual(['open', 'done', '10/12/2026, 02:30 PM', '-', '["a"]', '["a", "b"]']);
    });

    test('shows dates in the language of the app', async () => {
        TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'de' }] });
        const root: HTMLElement = await render();

        expect(getValues(root)[2]).toBe('12.10.2026, 14:30');
    });

    test('takes its date format and texts from the config', async () => {
        TestBed.configureTestingModule({ providers: [provideChangesConfig({ dateFormat: 'yyyy-MM-dd', labels: { previousValue: 'Stored' } })] });
        const root: HTMLElement = await render();

        expect([...root.querySelectorAll('thead th')].map(header => header.textContent.trim())).toEqual(['Property', 'Stored', 'New value']);
        expect(getValues(root)[2]).toBe('2026-10-12');
    });

    test('shows nothing without changes', async () => {
        const root: HTMLElement = await render([]);

        expect(root.querySelector('ngx-changes')?.childElementCount).toBe(0);
    });
});