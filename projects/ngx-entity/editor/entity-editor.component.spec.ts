// the editor on a page of an app, like a page of settings that creates its one entity and edits it from then on.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, inject, Injectable, InjectionToken, signal, WritableSignal } from '@angular/core';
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

// the folder an app configures, which a new mirror starts with.
const DEFAULT_FOLDER: InjectionToken<string> = new InjectionToken<string>('DEFAULT_FOLDER');

class ConfiguredMirror {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true, display: false })
    id!: string;

    @Property.string({ displayName: 'Folder', default: () => inject(DEFAULT_FOLDER) })
    folder!: string;
}

@Injectable({ providedIn: 'root' })
class ConfiguredMirrorService extends EntityService<ConfiguredMirror> {
    readonly entity: EntityClass<ConfiguredMirror> = ConfiguredMirror;
    readonly baseUrl: string = '/api/mirror';
}

@Component({
    selector: 'ngx-configured-mirror-page',
    template: '<ngx-entity-editor [service]="service" />',
    imports: [EntityEditorComponent]
})
class ConfiguredMirrorPageComponent {
    protected readonly service: ConfiguredMirrorService = inject(ConfiguredMirrorService);
}

class Topic {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true, display: false })
    id!: string;

    @Property.string({ displayName: 'Title' })
    title!: string;

    @Property.string({ displayName: 'Owner' })
    owner!: string;
}

@Injectable({ providedIn: 'root' })
class TopicService extends EntityService<Topic> {
    readonly entity: EntityClass<Topic> = Topic;
    readonly baseUrl: string = '/api/topics';
}

// a page that gets the entity again whenever it changes on the server, like by someone else.
@Component({
    selector: 'ngx-topic-page',
    template: `
        <ngx-entity-editor [service]="service" [entity]="topic()" [showCancel]="false" [showHeading]="showHeading()" (saved)="topic.set($event)" />
    `,
    imports: [EntityEditorComponent]
})
class TopicPageComponent {
    protected readonly service: TopicService = inject(TopicService);

    readonly topic: WritableSignal<Topic> = signal({ id: 't1', title: 'Roadmap', owner: 'Ada' });

    readonly showHeading: WritableSignal<boolean> = signal(true);
}

async function openTopicPage(): Promise<ComponentFixture<TopicPageComponent>> {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture: ComponentFixture<TopicPageComponent> = TestBed.createComponent(TopicPageComponent);
    await vi.waitFor(() => {
        TestBed.tick();
        expect(FormTestingUtilities.findLabelledInput(fixture.nativeElement as HTMLElement, 'Owner')).toBeDefined();
    });
    return fixture;
}

function typeInto(root: HTMLElement, label: string, value: string): HTMLInputElement {
    const input: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(root, label);
    if (input == undefined) {
        throw new Error(`There is no input labelled "${label}".`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
    TestBed.tick();
    return input;
}

// what the fields say of the values saved meanwhile.
function findConflictTexts(root: HTMLElement): string[] {
    return [...root.querySelectorAll('[data-entity-form-key] p')]
        .map(paragraph => paragraph.textContent.trim())
        .filter(text => text.includes('meanwhile'));
}

function findButton(root: HTMLElement, text: string): HTMLButtonElement | undefined {
    return [...root.querySelectorAll('button')].find(button => button.textContent.trim() === text);
}

describe('EntityEditorComponent', () => {
    test('starts a new entity with a default that injects what the app configures', async () => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), { provide: DEFAULT_FOLDER, useValue: 'files/shared' }]
        });
        const fixture: ComponentFixture<ConfiguredMirrorPageComponent> = TestBed.createComponent(ConfiguredMirrorPageComponent);

        const input: HTMLInputElement = await vi.waitFor(() => {
            TestBed.tick();
            const found: HTMLInputElement | null = (fixture.nativeElement as HTMLElement).querySelector('input');
            if (found == undefined) {
                throw new Error('The form did not render.');
            }
            return found;
        });
        expect(input.value).toBe('files/shared');
    });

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
        // everything of a new entity is a change, so it lists none
        expect(findButton(root, '1 change')).toBeUndefined();

        FormTestingUtilities.click(root, 'Save');
        const request: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/mirror' }));
        request.flush({ id: 'm1', folder: 'files/ada' });

        await vi.waitFor(() => {
            TestBed.tick();
            expect(fixture.componentInstance.mirror()).toEqual({ id: 'm1', folder: 'files/ada' });
            expect(root.querySelector('[aria-label="Unsaved changes"]')).toBeNull();
            expect([...root.querySelectorAll('button')].find(button => button.textContent.trim() === 'Save')?.disabled).toBe(true);
        });

        input.value = 'files/grace';
        input.dispatchEvent(new Event('input'));
        TestBed.tick();
        expect(findButton(root, '1 change')).toBeDefined();
    });

    test('leaves out its heading, and the room of it, where the page names the entity', async () => {
        const fixture: ComponentFixture<TopicPageComponent> = await openTopicPage();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect(root.querySelector('h2')?.textContent.trim()).toBe('Edit');

        fixture.componentInstance.showHeading.set(false);
        TestBed.tick();

        expect(root.querySelector('h1, h2')).toBeNull();
        expect(root.querySelector('div.min-h-10.hidden')).not.toBeNull();
    });

    test('keeps what the user changed when the entity changes on the server, and shows the rest as it was saved', async () => {
        const fixture: ComponentFixture<TopicPageComponent> = await openTopicPage();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        typeInto(root, 'Title', 'Roadmap 2027');

        fixture.componentInstance.topic.set({ id: 't1', title: 'Roadmap', owner: 'Grace' });
        TestBed.tick();

        expect(FormTestingUtilities.findLabelledInput(root, 'Title')?.value).toBe('Roadmap 2027');
        expect(FormTestingUtilities.findLabelledInput(root, 'Owner')?.value).toBe('Grace');
        expect(findConflictTexts(root)).toEqual([]);
        expect(findButton(root, '1 change')).toBeDefined();
    });

    test('shows a value someone else saved where the user changed it as well, until the user takes it', async () => {
        const fixture: ComponentFixture<TopicPageComponent> = await openTopicPage();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        typeInto(root, 'Title', 'Roadmap 2027');

        fixture.componentInstance.topic.set({ id: 't1', title: 'Plans', owner: 'Ada' });
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findConflictTexts(root)).toEqual(['Someone else changed this meanwhile to: Plans']);
        });
        expect(FormTestingUtilities.findLabelledInput(root, 'Title')?.value).toBe('Roadmap 2027');

        // another change of the server keeps it, as the user's value still differs from the one saved
        fixture.componentInstance.topic.set({ id: 't1', title: 'Plans', owner: 'Grace' });
        TestBed.tick();
        expect(findConflictTexts(root)).toEqual(['Someone else changed this meanwhile to: Plans']);

        FormTestingUtilities.click(root, 'Use theirs');
        TestBed.tick();
        expect(FormTestingUtilities.findLabelledInput(root, 'Title')?.value).toBe('Plans');
        expect(findConflictTexts(root)).toEqual([]);
        expect(findButton(root, 'Save')?.disabled).toBe(true);
    });

    test('drops the note once the user changes the value again', async () => {
        const fixture: ComponentFixture<TopicPageComponent> = await openTopicPage();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        typeInto(root, 'Title', 'Roadmap 2027');
        fixture.componentInstance.topic.set({ id: 't1', title: 'Plans', owner: 'Ada' });
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findConflictTexts(root)).toHaveLength(1);
        });

        typeInto(root, 'Title', 'Roadmap 2028');

        expect(findConflictTexts(root)).toEqual([]);
    });

    test('takes what the server saved as it answered it, without a change or a note when the page gives it back', async () => {
        const fixture: ComponentFixture<TopicPageComponent> = await openTopicPage();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        typeInto(root, 'Title', ' Roadmap 2027 ');

        FormTestingUtilities.click(root, 'Save');
        const request: TestRequest = await vi.waitFor(() => {
            return TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: '/api/topics/t1' });
        });
        expect(request.request.body).toEqual({ title: ' Roadmap 2027 ' });
        // the server trims it
        request.flush({ id: 't1', title: 'Roadmap 2027', owner: 'Ada' });

        await vi.waitFor(() => {
            TestBed.tick();
            expect(fixture.componentInstance.topic().title).toBe('Roadmap 2027');
        });
        expect(FormTestingUtilities.findLabelledInput(root, 'Title')?.value).toBe('Roadmap 2027');
        expect(findConflictTexts(root)).toEqual([]);
        expect(findButton(root, 'Save')?.disabled).toBe(true);
    });
});