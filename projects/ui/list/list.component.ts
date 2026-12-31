import { booleanAttribute, Component, computed, inject, input, InputSignal, InputSignalWithTransform, Signal } from '@angular/core';

import { ListConfig } from './list-config.model';
import { LIST_CONFIG } from './list-config.provider';

// empty:hidden: a list without items and without an empty text takes no space, comments of the control flow don't count.
const LIST_CLASSES: Record<'bordered' | 'plain', string> = {
    bordered: 'divide-y divide-outline-variant rounded-table border border-outline-variant empty:hidden',
    plain: 'divide-y divide-outline-variant empty:hidden'
};

// hidden unless it is the only child of the list, which it is while no item is projected, so the list needs no count.
const EMPTY_CLASSES: Record<'bordered' | 'plain', string> = {
    bordered: 'hidden px-4 py-3 text-body text-on-surface-variant only:block',
    plain: 'hidden py-3 text-body text-on-surface-variant only:block'
};

/**
 * A list of items with lines between them, like the sessions of a user or the files of a folder:
 * `<ui-list><ui-list-item>…</ui-list-item></ui-list>`. Each ui-list-item shows a title, a supporting text and buttons
 * at its end, or any content of its own.
 */
@Component({
    selector: 'ui-list',
    templateUrl: './list.component.html',
    host: {
        // gone with its list, so a list without items or empty text takes no gap of a grid or flex box either
        class: 'block has-[>ul:empty]:hidden'
    }
})
export class ListComponent {
    private readonly config: ListConfig = inject(LIST_CONFIG);

    /**
     * Whether the list has a border with rounded corners around its items, or only the lines between them, like a list
     * that sits on a card already.
     */
    readonly bordered: InputSignalWithTransform<boolean, unknown> = input(this.config.bordered, { transform: booleanAttribute });

    /**
     * Whether every second item has a faint background, like the rows of a table, so one item is told apart from the
     * next at a glance in a long list of items that look alike, like log entries.
     */
    readonly striped: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * What the list says while it has no items, like 'No sessions'. Without one, a list without items isn't shown.
     */
    readonly emptyText: InputSignal<string | undefined> = input<string>();

    /**
     * The tailwind classes of the list.
     */
    protected readonly classes: Signal<string> = computed(() => LIST_CLASSES[this.bordered() ? 'bordered' : 'plain']);

    /**
     * The tailwind classes of the empty text.
     */
    protected readonly emptyClasses: Signal<string> = computed(() => EMPTY_CLASSES[this.bordered() ? 'bordered' : 'plain']);
}