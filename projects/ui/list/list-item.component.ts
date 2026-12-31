import { Component, computed, inject, Signal } from '@angular/core';

import { ListComponent } from './list.component';

// the padding at the sides only inside a border, a plain list lines up with the text around it.
const ITEM_CLASSES: Record<'bordered' | 'plain', string> = {
    bordered: 'flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3',
    plain: 'flex flex-wrap items-center gap-x-4 gap-y-2 py-3'
};

// of-type: the empty text is an li, so it doesn't count. Only the last item can be striped at a corner of the border,
// the first is never second: it rounds its own bottom corners rather than the list clipping them, which would cut off
// what reaches past an item, like a focus ring.
const STRIPED_CLASSES: string = 'nth-of-type-[2n]:bg-primary-faint last-of-type:rounded-b-table';

/**
 * An item of a ui-list. Mark what it projects with `uiListItemTitle` for its title, `uiListItemSupporting` for a line
 * below it and `uiListItemTrailing` for buttons at its end, like `<button ui-button uiListItemTrailing>`. Anything
 * else it projects goes below the supporting text, for items that show more, like a description list.
 */
@Component({
    selector: 'ui-list-item',
    templateUrl: './list-item.component.html',
    host: {
        // a list item of the list of ui-list, without being an li, which only the consumer could write.
        role: 'listitem',
        '[class]': 'classes()'
    }
})
export class ListItemComponent {
    private readonly list: ListComponent = inject(ListComponent);

    /**
     * The tailwind classes of the item.
     */
    protected readonly classes: Signal<string> = computed(() => {
        const layout: string = ITEM_CLASSES[this.list.bordered() ? 'bordered' : 'plain'];
        return this.list.striped() ? `${layout} ${STRIPED_CLASSES}` : layout;
    });
}