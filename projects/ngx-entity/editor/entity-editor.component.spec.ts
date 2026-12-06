// the editor on a page of an app, like a page of settings that creates its one entity and edits it from then on.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, inject, Injectable, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { EntityClass, Property } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { FormTestingUtilities } from 'testing/form';
import { describe, expect, test, vi } from 'vitest';

class Mirror {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true, display: false })
    id!: string;

    @Property.string({ displayName: 'Folder' })
    folder!: string;
}

@Injectable({ providedIn: 'root' })
class MirrorService extends EntityService<Mirror> {
    readonly entity: EntityClass<Mirror> = Mirror;
    readonly baseUrl: string = '/api/mirror';
}

// a page that has no entity until the editor created it, and edits that one from then on.
@Component({
    selector: 'ngx-mirror-page',
    template: '<ngx-entity-editor #editor [service]="service" [entity]="mirror()" [showCancel]="false" (saved)="mirror.set($event)" />',
    imports: [EntityEditorComponent]
})
class MirrorPageComponent {
    protected readonly service: MirrorService = inject(MirrorService);

    readonly mirror: WritableSignal<Mirror | undefined> = signal(undefined);
}

describe('EntityEditorComponent', () => {
    test('edits the entity it created without a change left, as the server answered it', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const fixture: ComponentFixture<MirrorPageComponent> = TestBed.createComponent(MirrorPageComponent);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        const input: HTMLInputElement = await vi.waitFor(() => {
            TestBed.tick();
            const found: HTMLInputElement | null = root.querySelector('input');
            if (found == undefined) {
                throw new Error('The form did not render.');
            }
            return found;
        });
        input.value = 'files/ada';
        input.dispatchEvent(new Event('input'));
        TestBed.tick();

        FormTestingUtilities.click(root, 'Save');
        const request: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/mirror' }));
        request.flush({ id: 'm1', folder: 'files/ada' });

        await vi.waitFor(() => {
            TestBed.tick();
            expect(fixture.componentInstance.mirror()).toEqual({ id: 'm1', folder: 'files/ada' });
            expect(root.querySelector('[aria-label="Unsaved changes"]')).toBeNull();
            expect([...root.querySelectorAll('button')].find(button => button.textContent.trim() === 'Save')?.disabled).toBe(true);
        });
    });
});