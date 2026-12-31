import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Injectable, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityClass, Property } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { EntityService } from '@service-soft/ngx-entity/service';
import { afterEach, describe, expect, test, vi } from 'vitest';

class Team {
    @Property.string({ displayName: 'Id', format: 'uuid' })
    id!: string;

    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.string({ displayName: 'Email', format: 'email' })
    email!: string;

    @Property.boolean({ displayName: 'Archived' })
    archived!: boolean;
}

type TeamFilter = { name: 'iLike', archived: 'equals' };

@Injectable({ providedIn: 'root' })
class TeamService extends EntityService<Team, TeamFilter> {
    readonly entity: EntityClass<Team> = Team;
    readonly baseUrl: string = '/api/teams';
    override readonly filter: TeamFilter = { name: 'iLike', archived: 'equals' };
}

class Task {
    @Property.string({ displayName: 'Team', format: 'uuid' })
    teamId!: string;

    @Property.manyToOne({
        displayName: 'Team',
        target: () => Team,
        joinColumn: 'teamId',
        service: () => TeamService,
        label: 'name',
        // only the teams that still work
        filter: () => ({ archived: false }),
        details: ['email']
    })
    team?: Team;
}

const CORE: Team = { id: 't1', name: 'Core', email: 'core@example.com', archived: false };

@Component({
    selector: 'ngx-host',
    template: '<ngx-entity-form [entity]="entity" mode="update" [(value)]="value" />',
    imports: [EntityFormComponent]
})
class HostComponent {
    readonly entity: EntityClass<Task> = Task;
    readonly value: WritableSignal<Partial<Task>> = signal({ teamId: CORE.id, team: CORE });
}

describe('EntityReferenceFieldComponent', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
    });

    test('searches with the filter of the relation, and shows the details of the chosen entity below the field', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const http: HttpTestingController = TestBed.inject(HttpTestingController);
        // the field only becomes stable once its search is answered.
        const search: TestRequest = await vi.waitFor(() => {
            TestBed.tick();
            return http.expectOne(candidate => candidate.url === '/api/teams');
        }, { timeout: 2000 });
        // the first entities, until the user types
        expect(search.request.params.get('filter')).toBe(JSON.stringify({ archived: false }));
        search.flush({ items: [CORE], totalAmount: 1 });
        await fixture.whenStable();

        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect([...root.querySelectorAll('dt')].map(term => term.textContent.trim())).toEqual(['Email']);
        expect(root.querySelector('dd')?.textContent.trim()).toBe('core@example.com');

        // the select shows the chosen team, and searches for what the user types
        const combobox: HTMLInputElement | undefined = root.querySelector<HTMLInputElement>('input[role="combobox"]') ?? undefined;
        expect(combobox?.value).toBe('Core');
        if (combobox != undefined) {
            combobox.value = 'Pla';
            combobox.dispatchEvent(new Event('input'));
        }
        const typed: TestRequest = await vi.waitFor(() => {
            TestBed.tick();
            return http.expectOne(candidate => candidate.url === '/api/teams');
        }, { timeout: 2000 });
        expect(typed.request.params.get('filter')).toBe(JSON.stringify({ archived: false, name: 'Pla' }));
    });
});