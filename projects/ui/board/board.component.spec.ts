import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { BoardColumn } from './board-column.model';
import { BoardMove } from './board-move.model';
import { BoardComponent } from './board.component';

/**
 * A card of the specs.
 */
type Card = {
    /**
     * Its id.
     */
    id: string,
    /**
     * Its title.
     */
    title: string
};

const WRITE: Card = { id: 'write', title: 'Write the post' };
const REVIEW: Card = { id: 'review', title: 'Review the post' };
const PUBLISH: Card = { id: 'publish', title: 'Publish the post' };
const SHARE: Card = { id: 'share', title: 'Share the post' };

/**
 * Gets the columns of the specs: two cards to do, one in progress, none done.
 * @returns The columns.
 */
function getColumns(): BoardColumn<Card>[] {
    return [
        { key: 'todo', label: 'To do', items: [WRITE, REVIEW] },
        { key: 'doing', label: 'Doing', items: [PUBLISH] },
        { key: 'done', label: 'Done', items: [] }
    ];
}

@Component({
    selector: 'ui-host',
    template: `
        <ui-board
            label="Blog"
            [movable]="movable()"
            [card]="card"
            [itemKey]="getKey"
            [itemLabel]="getTitle"
            [(columns)]="columns"
            (move)="moves.push($event)"
        />
        <ng-template #card let-item><a href="#{{ item.id }}">{{ item.title }}</a></ng-template>
        <button type="button">Outside</button>
    `,
    imports: [BoardComponent]
})
class HostComponent {
    readonly columns: WritableSignal<BoardColumn<Card>[]> = signal(getColumns());
    readonly movable: WritableSignal<boolean> = signal(true);
    readonly moves: BoardMove<Card>[] = [];
    readonly getKey: (card: Card) => string = card => card.id;
    readonly getTitle: (card: Card) => string = card => card.title;
}

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    // the focus of the specs needs the host in the page
    document.body.append(fixture.nativeElement as HTMLElement);
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findTitles(root: HTMLElement): string[][] {
    return [...root.querySelectorAll('ul.cdk-drop-list')].map(list => {
        return [...list.querySelectorAll(':scope > li a')].map(link => link.textContent.trim());
    });
}

function findHandle(root: HTMLElement, title: string): HTMLButtonElement {
    const handle: HTMLButtonElement | null = root.querySelector(`button[aria-label="Move ${title}"]`);
    if (handle == undefined) {
        throw new Error(`There is no handle of "${title}".`);
    }
    return handle;
}

function pressAlt(element: HTMLElement, key: string): KeyboardEvent {
    const event: KeyboardEvent = new KeyboardEvent('keydown', { key, altKey: true, bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    return event;
}

function getAnnouncement(root: HTMLElement): string {
    return root.querySelector('[role="status"]')?.textContent.trim() ?? '';
}

describe('BoardComponent', () => {
    test('shows each column with its heading naming the list of its cards, and each card from the template', async () => {
        const [, root] = await render();

        expect([...root.querySelectorAll('h2')].map(heading => heading.textContent.trim())).toEqual(['To do', 'Doing', 'Done']);
        const list: HTMLElement | null = root.querySelector('ul');
        expect(root.querySelector(`#${list?.getAttribute('aria-labelledby') ?? ''}`)?.textContent.trim()).toBe('To do');
        expect(findTitles(root)).toEqual([['Write the post', 'Review the post'], ['Publish the post'], []]);
        const handle: HTMLButtonElement = findHandle(root, 'Write the post');
        expect(handle.getAttribute('aria-keyshortcuts')).toBe('Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight');
        expect(root.querySelector(`#${handle.getAttribute('aria-describedby') ?? ''}`)?.textContent.trim()).toBe('Alt and the arrow keys move it.');
    });

    test('moves a card down and up inside of its column with alt and the arrow keys, and keeps the focus on it', async () => {
        const [fixture, root] = await render();
        findHandle(root, 'Write the post').focus();

        const event: KeyboardEvent = pressAlt(findHandle(root, 'Write the post'), 'ArrowDown');
        await fixture.whenStable();

        expect(event.defaultPrevented).toBe(true);
        expect(findTitles(root)[0]).toEqual(['Review the post', 'Write the post']);
        expect(fixture.componentInstance.columns()[0]?.items).toEqual([REVIEW, WRITE]);
        expect(fixture.componentInstance.moves).toEqual([{ item: WRITE, from: 'todo', to: 'todo', after: REVIEW, index: 1 }]);
        expect(getAnnouncement(root)).toBe('Write the post moved to To do, position 2 of 2.');
        expect(document.activeElement).toBe(findHandle(root, 'Write the post'));

        pressAlt(findHandle(root, 'Write the post'), 'ArrowUp');
        await fixture.whenStable();
        expect(findTitles(root)[0]).toEqual(['Write the post', 'Review the post']);
        expect(fixture.componentInstance.moves[1]).toEqual({ item: WRITE, from: 'todo', to: 'todo', after: undefined, index: 0 });
        expect(document.activeElement).toBe(findHandle(root, 'Write the post'));
    });

    test('moves a card to the column after and before it at the same place, and does nothing past the last one', async () => {
        const [fixture, root] = await render();
        findHandle(root, 'Review the post').focus();

        pressAlt(findHandle(root, 'Review the post'), 'ArrowRight');
        await fixture.whenStable();
        // the second place of a column of one card is its end
        expect(findTitles(root)).toEqual([['Write the post'], ['Publish the post', 'Review the post'], []]);
        expect(fixture.componentInstance.moves[0]).toEqual({ item: REVIEW, from: 'todo', to: 'doing', after: PUBLISH, index: 1 });
        expect(getAnnouncement(root)).toBe('Review the post moved to Doing, position 2 of 2.');
        expect(document.activeElement).toBe(findHandle(root, 'Review the post'));

        pressAlt(findHandle(root, 'Review the post'), 'ArrowRight');
        pressAlt(findHandle(root, 'Review the post'), 'ArrowRight');
        await fixture.whenStable();
        expect(findTitles(root)[2]).toEqual(['Review the post']);
        expect(fixture.componentInstance.moves).toHaveLength(2);

        pressAlt(findHandle(root, 'Review the post'), 'ArrowLeft');
        await fixture.whenStable();
        expect(findTitles(root)[1]).toEqual(['Review the post', 'Publish the post']);
        expect(document.activeElement).toBe(findHandle(root, 'Review the post'));
    });

    test('leaves arrow keys without alt to the page', async () => {
        const [fixture, root] = await render();

        const event: KeyboardEvent = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
        findHandle(root, 'Write the post').dispatchEvent(event);
        await fixture.whenStable();

        expect(event.defaultPrevented).toBe(false);
        expect(fixture.componentInstance.moves).toEqual([]);
    });

    test('moves a card with the menu of its handle, up, down and to the end of another column', async () => {
        const [fixture, root] = await render();
        const handle: HTMLButtonElement = findHandle(root, 'Write the post');
        const menu: HTMLElement | null = root.querySelector(`#${handle.getAttribute('popovertarget') ?? ''}`);
        const items: HTMLButtonElement[] = [...menu?.querySelectorAll('button') ?? []];

        expect(items.map(item => [item.textContent.trim(), item.disabled])).toEqual([
            ['Move up', true],
            ['Move down', false],
            ['Move to Doing', false],
            ['Move to Done', false]
        ]);

        handle.focus();
        items[3]?.click();
        await fixture.whenStable();
        expect(findTitles(root)).toEqual([['Review the post'], ['Publish the post'], ['Write the post']]);
        expect(fixture.componentInstance.moves).toEqual([{ item: WRITE, from: 'todo', to: 'done', after: undefined, index: 0 }]);
        expect(getAnnouncement(root)).toBe('Write the post moved to Done, position 1 of 1.');
        expect(document.activeElement).toBe(findHandle(root, 'Write the post'));
    });

    test('keeps the focus on an element of a card that another user moves, and on its place once it is gone', async () => {
        const [fixture, root] = await render();
        const link: HTMLAnchorElement | null = root.querySelector('a[href="#review"]');
        link?.focus();

        fixture.componentInstance.columns.set([
            { key: 'todo', label: 'To do', items: [WRITE] },
            { key: 'doing', label: 'Doing', items: [REVIEW, PUBLISH] },
            { key: 'done', label: 'Done', items: [SHARE] }
        ]);
        await fixture.whenStable();
        expect(findTitles(root)).toEqual([['Write the post'], ['Review the post', 'Publish the post'], ['Share the post']]);
        expect(document.activeElement).toBe(root.querySelector('a[href="#review"]'));
        // changes from outside are no moves of the user
        expect(fixture.componentInstance.moves).toEqual([]);

        fixture.componentInstance.columns.set([
            { key: 'todo', label: 'To do', items: [WRITE] },
            { key: 'doing', label: 'Doing', items: [PUBLISH] },
            { key: 'done', label: 'Done', items: [SHARE] }
        ]);
        await fixture.whenStable();
        expect(document.activeElement).toBe(findHandle(root, 'Publish the post'));
    });

    test('leaves the focus where the user moved it out of the board', async () => {
        const [fixture, root] = await render();
        findHandle(root, 'Write the post').focus();
        const outside: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(button => button.textContent === 'Outside');
        outside?.focus();

        fixture.componentInstance.columns.set([{ key: 'todo', label: 'To do', items: [REVIEW] }]);
        await fixture.whenStable();

        expect(document.activeElement).toBe(outside);
    });

    test('has no handles and moves nothing while it isn\'t movable', async () => {
        const [fixture, root] = await render();
        fixture.componentInstance.movable.set(false);
        await fixture.whenStable();

        expect(root.querySelectorAll('button[aria-label^="Move"]')).toHaveLength(0);
        expect(findTitles(root)[0]).toEqual(['Write the post', 'Review the post']);
    });
});
