import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { afterRenderEffect, booleanAttribute, Component, computed, ElementRef, inject, input, InputSignal, InputSignalWithTransform, model, ModelSignal, output, OutputEmitterRef, Signal, signal, TemplateRef, WritableSignal } from '@angular/core';
import { faGripVertical } from '@fortawesome/free-solid-svg-icons/faGripVertical';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { IconComponent } from '@service-soft/ui/icon';
import { MenuComponent, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';

import { BoardCardContext } from './board-card-context.model';
import { BoardColumnContext } from './board-column-context.model';
import { BoardColumn } from './board-column.model';
import { BoardConfig } from './board-config.model';
import { BOARD_CONFIG } from './board-config.provider';
import { BoardMoveResult } from './board-move-result.model';
import { BoardMove } from './board-move.model';
import { BoardUtilities } from './board.utilities';

/**
 * A card of a column as the template shows it.
 */
type BoardCardView<T> = {
    /**
     * The item of the card.
     */
    item: T,
    /**
     * The key of the item.
     */
    key: string,
    /**
     * The name of its button that moves it.
     */
    moveLabel: string,
    /**
     * Whether it is the first of its column.
     */
    first: boolean,
    /**
     * Whether it is the last of its column.
     */
    last: boolean
};

/**
 * Another column a card can move to, as its menu offers it.
 */
type BoardTargetView = {
    /**
     * The index of the column.
     */
    index: number,
    /**
     * How many cards it holds, the place a card moves to at its end.
     */
    count: number,
    /**
     * The item of the menu that moves a card there.
     */
    label: string
};

/**
 * A column as the template shows it.
 */
type BoardColumnView<T> = {
    /**
     * The column.
     */
    column: BoardColumn<T>,
    /**
     * The id of its heading, which names its list.
     */
    headingId: string,
    /**
     * Its cards.
     */
    cards: BoardCardView<T>[],
    /**
     * The other columns its cards can move to.
     */
    targets: BoardTargetView[]
};

/**
 * Where the focus was inside of the board: the element at a place inside of a card, a header or a footer.
 */
type BoardFocus = {
    /**
     * The value of data-board-focus of the card, header or footer, like 'card:<key>'.
     */
    scope: string,
    /**
     * The index of the element among the elements inside of it.
     */
    path: number,
    /**
     * The tag of the element.
     */
    tagName: string,
    /**
     * The key of the column of a card, or undefined for a header or footer.
     */
    column: string | undefined,
    /**
     * The index of a card in its column.
     */
    index: number
};

let nextId: number = 0;

/**
 * A board of columns with cards, like the tasks of a project or the deals of a sales pipeline:
 * `<ui-board label="Website" [card]="card" [itemKey]="getKey" [itemLabel]="getTitle" [(columns)]="columns" (move)="save($event)" />`.
 * The cards are the template `card`, which gets the item, and each column may have a `columnHeader` and a
 * `columnFooter`, like for actions of the column or a form that adds a card.
 * A card moves by dragging its handle, by alt and the arrow keys on its handle, or by the menu the handle opens, so it
 * never needs to be dragged. The board updates `columns` and emits `move`, and screen readers announce where the card
 * went. Columns set from outside, like a change another user made, replace the ones shown, and the focus stays with
 * the element it was on, also when that moved.
 */
@Component({
    selector: 'ui-board',
    templateUrl: './board.component.html',
    imports: [
        ButtonComponent,
        CdkDrag,
        CdkDragHandle,
        CdkDropList,
        CdkDropListGroup,
        CdkScrollable,
        HeadingComponent,
        IconComponent,
        MenuComponent,
        MenuItemComponent,
        MenuTriggerDirective,
        NgTemplateOutlet,
        ScrollRegionDirective
    ],
    host: {
        class: 'block',
        '(focusin)': 'rememberFocus($event)',
        '(focusout)': 'forgetFocus($event)'
    }
})
export class BoardComponent<T> {
    private readonly config: BoardConfig = inject(BOARD_CONFIG);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly document: Document = inject(DOCUMENT);

    /**
     * The columns with their items, bind them with `[(columns)]`. The board sets them after a move.
     */
    readonly columns: ModelSignal<BoardColumn<T>[]> = model.required<BoardColumn<T>[]>();

    /**
     * The name of the board, read by screen readers once it scrolls sideways.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * Gets what tells an item apart from the others, like its id.
     */
    readonly itemKey: InputSignal<(item: T) => string> = input.required<(item: T) => string>();

    /**
     * Gets what an item is called, like its title, which names its handle and the announcements of its moves.
     */
    readonly itemLabel: InputSignal<(item: T) => string> = input.required<(item: T) => string>();

    /**
     * The content of a card, `<ng-template #card let-item let-column="column">`.
     */
    readonly card: InputSignal<TemplateRef<BoardCardContext<T>>> = input.required<TemplateRef<BoardCardContext<T>>>();

    /**
     * What shows next to the heading of a column, like a menu of its actions, `<ng-template #header let-column let-index="index">`.
     */
    readonly columnHeader: InputSignal<TemplateRef<BoardColumnContext<T>> | undefined> = input<TemplateRef<BoardColumnContext<T>>>();

    /**
     * What shows below the cards of a column, like a form that adds a card.
     */
    readonly columnFooter: InputSignal<TemplateRef<BoardColumnContext<T>> | undefined> = input<TemplateRef<BoardColumnContext<T>>>();

    /**
     * Whether the user can move the cards. Without it, the cards have no handle. The default comes from
     * provideBoardConfig.
     */
    readonly movable: InputSignalWithTransform<boolean, unknown> = input(this.config.movable, { transform: booleanAttribute });

    /**
     * The level of the headings of the columns. The default comes from provideBoardConfig.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input<HeadingLevel>(this.config.headingLevel);

    /**
     * Emits each move of the user, once `columns` holds it.
     */
    readonly move: OutputEmitterRef<BoardMove<T>> = output<BoardMove<T>>();

    /**
     * The icon of the handle of a card.
     */
    protected readonly gripIcon: typeof faGripVertical = faGripVertical;

    /**
     * The id of the hint of the handles.
     */
    protected readonly hintId: string = `ui-board-${nextId++}-hint`;

    /**
     * Tells screen readers that alt and the arrow keys move a card.
     */
    protected readonly keyboardHint: string = this.config.keyboardHint;

    /**
     * The items of the menu of a card that move it up and down.
     */
    protected readonly moveUpLabel: string = this.config.moveUpLabel;

    /**
     * The item of the menu of a card that moves it down.
     */
    protected readonly moveDownLabel: string = this.config.moveDownLabel;

    /**
     * What the board last said about a move, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * The columns as the template shows them.
     */
    protected readonly view: Signal<BoardColumnView<T>[]> = computed(() => {
        const columns: BoardColumn<T>[] = this.columns();
        const getKey: (item: T) => string = this.itemKey();
        const getLabel: (item: T) => string = this.itemLabel();
        return columns.map((column, columnIndex) => ({
            column,
            headingId: `${this.hintId}-column-${columnIndex}`,
            cards: column.items.map((item, index) => ({
                item,
                key: getKey(item),
                moveLabel: this.config.moveLabel(getLabel(item)),
                first: index === 0,
                last: index === column.items.length - 1
            })),
            targets: columns.flatMap((target, index) => index === columnIndex
                ? []
                : [{ index, count: target.items.length, label: this.config.moveToLabel(target.label) }])
        }));
    });

    // the element that had the focus last, while it is inside of the board. A change of the columns re-renders the
    // cards it touches, and the browser drops the focus of an element that leaves the page or moves inside of it.
    private lastFocus: BoardFocus | undefined;

    constructor() {
        afterRenderEffect(() => {
            this.view();
            this.restoreFocus();
        });
    }

    /**
     * Moves a card where the drop list of the cdk dropped it.
     * @param event - The drop of the cdk, with the keys of the columns as the data of the lists.
     */
    protected drop(event: CdkDragDrop<string>): void {
        const columns: BoardColumn<T>[] = this.columns();
        const from: number = columns.findIndex(column => column.key === event.previousContainer.data);
        const to: number = columns.findIndex(column => column.key === event.container.data);
        this.moveItem(from, event.previousIndex, to, event.currentIndex);
    }

    /**
     * Moves a card with alt and an arrow key on its handle: up and down inside of its column, and to the column before
     * or after it at the same place, which is the other way round from right to left.
     * @param event - The key that was pressed.
     * @param column - The index of the column of the card.
     * @param index - The index of the card in it.
     */
    // neither the cdk nor @angular/aria move an item of a list by the keyboard, and the menu of the handle does the
    // same for screen readers, whose arrow keys move through the page instead.
    protected moveByKey(event: KeyboardEvent, column: number, index: number): void {
        if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }
        const step: number = getComputedStyle(this.element).direction === 'rtl' ? -1 : 1;
        const targets: Record<string, [number, number] | undefined> = {
            ArrowUp: [column, index - 1],
            ArrowDown: [column, index + 1],
            ArrowLeft: [column - step, index],
            ArrowRight: [column + step, index]
        };
        const target: [number, number] | undefined = targets[event.key];
        if (target == undefined) {
            return;
        }
        // also when it can't go further, so the key does nothing else, like going back in the history of the browser
        event.preventDefault();
        if (target[1] >= 0) {
            this.moveItem(column, index, target[0], target[1]);
        }
    }

    /**
     * Moves a card to a place, the way the menu of its handle does.
     * @param from - The index of the column of the card.
     * @param fromIndex - The index of the card in it.
     * @param to - The index of the column to move it to.
     * @param toIndex - Its index there.
     */
    protected moveItem(from: number, fromIndex: number, to: number, toIndex: number): void {
        const result: BoardMoveResult<T> | undefined = BoardUtilities.moveItem(this.columns(), from, fromIndex, to, toIndex);
        if (result == undefined) {
            return;
        }
        const column: BoardColumn<T> | undefined = result.columns[to];
        this.columns.set(result.columns);
        this.announcement.set(this.config.movedLabel(
            this.itemLabel()(result.move.item),
            column?.label ?? '',
            result.move.index + 1,
            column?.items.length ?? 0
        ));
        this.move.emit(result.move);
    }

    /**
     * Remembers where the focus is inside of the board.
     * @param event - The focus event.
     */
    protected rememberFocus(event: FocusEvent): void {
        const target: EventTarget | null = event.target;
        const scope: HTMLElement | null | undefined = target instanceof Element
            ? target.closest<HTMLElement>('[data-board-focus]')
            : undefined;
        if (!(target instanceof Element) || scope == undefined) {
            this.lastFocus = undefined;
            return;
        }
        const card: boolean = scope.dataset['boardColumn'] != undefined;
        this.lastFocus = {
            scope: scope.dataset['boardFocus'] ?? '',
            path: [...scope.getElementsByTagName('*')].indexOf(target),
            tagName: target.tagName,
            column: card ? scope.dataset['boardColumn'] : undefined,
            index: card ? [...scope.parentElement?.children ?? []].indexOf(scope) : 0
        };
    }

    /**
     * Forgets the focus once the user moved it out of the board. Focus that the page dropped, which goes nowhere, is
     * given back after the next render.
     * @param event - The focus event.
     */
    // a click on something that takes no focus drops the focus as well, which would then come back with the next
    // change. Nothing tells it apart from an element the page removed, and coming back to the board is the lesser harm.
    protected forgetFocus(event: FocusEvent): void {
        if (event.relatedTarget instanceof Node && !this.element.contains(event.relatedTarget)) {
            this.lastFocus = undefined;
        }
    }

    private restoreFocus(): void {
        const focus: BoardFocus | undefined = this.lastFocus;
        const active: Element | null = this.document.activeElement;
        if (focus == undefined || (active != undefined && active !== this.document.body)) {
            return;
        }
        const scopes: HTMLElement[] = [...this.element.querySelectorAll<HTMLElement>('[data-board-focus]')];
        const scope: HTMLElement | undefined = scopes.find(candidate => candidate.dataset['boardFocus'] === focus.scope);
        if (scope != undefined) {
            const element: Element | undefined = scope.getElementsByTagName('*')[focus.path];
            const target: Element | null = element?.tagName === focus.tagName ? element : scope.querySelector('button, a[href], input');
            if (target instanceof HTMLElement) {
                target.focus();
            }
            return;
        }
        // a card that is gone hands the focus to the card at its place, or the last one of its column
        const cards: HTMLElement[] = scopes
            .filter(candidate => focus.column != undefined && candidate.dataset['boardColumn'] === focus.column);
        cards[Math.min(focus.index, cards.length - 1)]?.querySelector<HTMLElement>('button, a[href], input')?.focus();
    }
}