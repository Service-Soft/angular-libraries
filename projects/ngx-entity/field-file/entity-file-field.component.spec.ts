import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityClass, EntityFile, Property } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { describe, expect, test } from 'vitest';
import { FileReference } from 'zibri-contract';

class Expense {
    @Property.file({ displayName: 'Receipt', allowedMimeTypes: ['application/pdf'], maxSize: '1kb', required: false })
    receipt?: EntityFile | null;
}

const RECEIPT: FileReference = { name: 'receipt.pdf', mimeType: 'application/pdf', size: 4, url: '/api/expenses/e1/files/receipt' };

@Component({
    selector: 'ngx-host',
    template: '<ngx-entity-form [entity]="entity" mode="update" [(value)]="value" />',
    imports: [EntityFormComponent]
})
class HostComponent {
    readonly entity: EntityClass<Expense> = Expense;
    readonly value: WritableSignal<Partial<Expense>> = signal({ receipt: RECEIPT });
}

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    // the fields load their components first.
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getNativeInput(root: HTMLElement): HTMLInputElement {
    const input: HTMLInputElement | null = root.querySelector('input[type="file"]');
    if (input == undefined) {
        throw new Error('The file input did not render.');
    }
    return input;
}

describe('EntityFileFieldComponent', () => {
    test('shows the file of the server, takes the types and the size of its property, and takes a chosen file', async () => {
        const [fixture, root] = await render();
        const input: HTMLInputElement = getNativeInput(root);
        expect(input.accept).toBe('application/pdf');
        expect(root.querySelector('span[id$="-file-0"]')?.textContent?.trim()).toBe('receipt.pdf');

        const chosen: File = new File(['%PDF'], 'new.pdf', { type: 'application/pdf' });
        Object.defineProperty(input, 'files', { value: [chosen], configurable: true });
        input.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ receipt: chosen });

        // larger than the 1kb of its property
        const large: File = new File(['x'.repeat(2000)], 'large.pdf', { type: 'application/pdf' });
        Object.defineProperty(input, 'files', { value: [large], configurable: true });
        input.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(input.checkValidity()).toBe(false);
    });

    test('is null once the user removed the file, which removes it on the server', async () => {
        const [fixture, root] = await render();
        root.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')?.click();
        await fixture.whenStable();
        // eslint-disable-next-line unicorn/no-null -- a removed file is null, which zibri gets as an empty field
        expect(fixture.componentInstance.value()).toEqual({ receipt: null });
    });
});