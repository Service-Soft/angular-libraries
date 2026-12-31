import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { provideMetricConfig } from './metric-config.provider';
import { MetricComponent } from './metric.component';

@Component({
    selector: 'ui-metric-host',
    template: '<ui-metric label="Bank balance" [value]="value()" [hint]="hint()" />',
    imports: [MetricComponent]
})
class MetricHostComponent {
    readonly value: WritableSignal<number> = signal(12480.5);

    readonly hint: WritableSignal<string | undefined> = signal('as of 31.03.');
}

async function render(): Promise<[ComponentFixture<MetricHostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<MetricHostComponent> = TestBed.createComponent(MetricHostComponent);
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getTexts(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-metric > span')].map(element => element.textContent.trim());
}

describe('MetricComponent', () => {
    test('shows the label, the value in the format of the config and the hint', async () => {
        TestBed.configureTestingModule({ providers: [provideMetricConfig({ format: { style: 'currency', currency: 'EUR' } })] });
        const [, root] = await render();
        expect(getTexts(root)).toEqual(['Bank balance', '€12,480.50', 'as of 31.03.']);
    });

    test('shows a new value right away and leaves out a missing hint', async () => {
        const [fixture, root] = await render();
        fixture.componentInstance.value.set(-250);
        fixture.componentInstance.hint.set(undefined);
        await fixture.whenStable();
        expect(getTexts(root)).toEqual(['Bank balance', '-250']);
    });
});