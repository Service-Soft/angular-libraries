import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { provideListConfig } from './list-config.provider';
import { ListItemComponent } from './list-item.component';
import { ListComponent } from './list.component';

@Component({
    selector: 'ui-sessions',
    // the shape of every list: a title, a supporting text and a button per item.
    template: `<ui-list emptyText="No sessions" [bordered]="bordered()" [striped]="striped()">@for (session of sessions(); track session) {<ui-list-item><span uiListItemTitle>{{ session }}</span>
        <span uiListItemSupporting>Last active today</span><button type="button" uiListItemTrailing>Log out</button></ui-list-item>}</ui-list>`,
    imports: [ListComponent, ListItemComponent]
})
class SessionsComponent {
    readonly sessions: WritableSignal<string[]> = signal(['Firefox on Linux', 'Safari on iOS']);

    readonly bordered: WritableSignal<boolean> = signal(true);

    readonly striped: WritableSignal<boolean> = signal(false);
}

function render(): ComponentFixture<SessionsComponent> {
    const fixture: ComponentFixture<SessionsComponent> = TestBed.createComponent(SessionsComponent);
    fixture.detectChanges();
    return fixture;
}

function findList(fixture: ComponentFixture<SessionsComponent>): HTMLUListElement {
    const list: HTMLUListElement | null = (fixture.nativeElement as HTMLElement).querySelector('ul');
    if (list == undefined) {
        throw new Error('The list isn\'t rendered.');
    }
    return list;
}

describe('ListComponent', () => {
    test('is a list of items with their title, supporting text and buttons, and an empty text that stays hidden', () => {
        const list: HTMLUListElement = findList(render());

        expect(list.getAttribute('role')).toBe('list');
        const items: HTMLElement[] = [...list.querySelectorAll<HTMLElement>('[role="listitem"]')];
        expect(items.map(item => item.textContent.trim())).toEqual([
            'Firefox on LinuxLast active todayLog out',
            'Safari on iOSLast active todayLog out'
        ]);
        expect(list.querySelector('li')?.textContent).toBe('No sessions');
        // the empty text only shows while it is the only child, which css decides
        expect(list.querySelector('li')?.className).toContain('hidden');
        expect(list.querySelector('li')?.className).toContain('only:block');
    });

    test('keeps only its empty text as a child once it has no items', () => {
        const fixture: ComponentFixture<SessionsComponent> = render();

        fixture.componentInstance.sessions.set([]);
        fixture.detectChanges();

        expect([...findList(fixture).children].map(child => child.textContent)).toEqual(['No sessions']);
    });

    test('draws a border with padding at the sides, or with bordered false or its config only the lines between items', () => {
        const fixture: ComponentFixture<SessionsComponent> = render();
        expect(findList(fixture).classList).toContain('border');
        expect(findList(fixture).querySelector('ui-list-item')?.classList).toContain('px-4');

        fixture.componentInstance.bordered.set(false);
        fixture.detectChanges();
        expect(findList(fixture).classList).not.toContain('border');
        expect(findList(fixture).querySelector('ui-list-item')?.classList).not.toContain('px-4');
    });

    test('gives every second item a background with striped, counting only the items, not the empty text', () => {
        const fixture: ComponentFixture<SessionsComponent> = render();
        expect(findList(fixture).querySelector('ui-list-item')?.className).not.toContain('bg-primary-faint');

        fixture.componentInstance.striped.set(true);
        fixture.detectChanges();
        expect(findList(fixture).querySelector('ui-list-item')?.className).toContain('nth-of-type-[2n]:bg-primary-faint');
    });

    test('takes whether it is bordered from provideListConfig', () => {
        TestBed.configureTestingModule({ providers: [provideListConfig({ bordered: false })] });
        @Component({
            selector: 'ui-plain-list',
            template: '<ui-list><ui-list-item>Firefox on Linux</ui-list-item></ui-list>',
            imports: [ListComponent, ListItemComponent]
        })
        class PlainListComponent {}

        const fixture: ComponentFixture<PlainListComponent> = TestBed.createComponent(PlainListComponent);
        fixture.detectChanges();

        expect((fixture.nativeElement as HTMLElement).querySelector('ul')?.classList).not.toContain('border');
    });
});