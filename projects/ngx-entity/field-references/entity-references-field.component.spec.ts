import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Injectable, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityClass, Property } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { EntityService } from '@service-soft/ngx-entity/service';
import { afterEach, describe, expect, test, vi } from 'vitest';

class Tag {
    @Property.string({ displayName: 'Id', format: 'uuid' })
    id!: string;

    @Property.string({ displayName: 'Name' })
    name!: string;
}

type TagFilter = { name: 'iLike' };

@Injectable({ providedIn: 'root' })
class TagService extends EntityService<Tag, TagFilter> {
    readonly entity: EntityClass<Tag> = Tag;
    readonly baseUrl: string = '/api/tags';
    override readonly filter: TagFilter = { name: 'iLike' };
}

class Article {
    @Property.manyToMany({ displayName: 'Tags', target: () => Tag, inverseSide: 'name', service: () => TagService, label: 'name' })
    tags!: Tag[];
}

const ANGULAR: Tag = { id: 't1', name: 'Angular' };
const TYPESCRIPT: Tag = { id: 't2', name: 'TypeScript' };

@Component({
    selector: 'ngx-host',
    template: '<ngx-entity-form [entity]="entity" mode="update" [(value)]="value" />',
    imports: [EntityFormComponent]
})
class HostComponent {
    readonly entity: EntityClass<Article> = Article;
    readonly value: WritableSignal<Partial<Article>> = signal({ tags: [ANGULAR] });
}

// the field loads its component, then searches for the empty text, which it answers with the tags. It only becomes
// stable once its search is answered, so it can't be awaited before.
async function render(tags: Tag[]): Promise<[ComponentFixture<HostComponent>, HTMLElement, HttpTestingController]> {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const http: HttpTestingController = TestBed.inject(HttpTestingController);
    await answerSearch(fixture, http, tags);
    return [fixture, fixture.nativeElement as HTMLElement, http];
}

// the field asks the server once the user stopped typing.
async function answerSearch(fixture: ComponentFixture<HostComponent>, http: HttpTestingController, tags: Tag[]): Promise<TestRequest> {
    const request: TestRequest = await vi.waitFor(() => {
        TestBed.tick();
        return http.expectOne(candidate => candidate.url === '/api/tags');
    }, { timeout: 2000 });
    request.flush({ items: tags, totalAmount: tags.length });
    await fixture.whenStable();
    return request;
}

describe('EntityReferencesFieldComponent', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
    });

    test('shows the chosen entities as chips by their label, and adds one the server found for the typed text', async () => {
        const [fixture, root, http] = await render([ANGULAR]);
        expect([...root.querySelectorAll('li span')].map(chip => chip.textContent.trim())).toEqual(['Angular']);

        const input: HTMLInputElement | null = root.querySelector('input');
        if (input == undefined) {
            throw new Error('The input did not render.');
        }
        input.focus();
        input.value = 'Type';
        input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        const search: TestRequest = await answerSearch(fixture, http, [TYPESCRIPT]);
        // searched by the label, with the filter of the service of the tags
        expect(search.request.params.get('filter')).toBe(JSON.stringify({ name: 'Type' }));

        root.querySelector<HTMLElement>('[role="option"]')?.click();
        // the text is emptied, which searches again
        await answerSearch(fixture, http, [ANGULAR, TYPESCRIPT]);
        expect(fixture.componentInstance.value()).toEqual({ tags: [ANGULAR, TYPESCRIPT] });
        expect([...root.querySelectorAll('li span')].map(chip => chip.textContent.trim())).toEqual(['Angular', 'TypeScript']);
    });
});