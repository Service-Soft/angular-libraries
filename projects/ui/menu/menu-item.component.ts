import { booleanAttribute, Component, computed, inject, input, InputSignal, InputSignalWithTransform, Signal } from '@angular/core';
import { faChevronRight } from '@fortawesome/free-solid-svg-icons/faChevronRight';
import { IconComponent } from '@service-soft/ui/icon';
import { LinkUtilities } from '@service-soft/ui/link';

import { MenuItemColor } from './menu-item-color.type';
import { MenuComponent } from './menu.component';

// drawn like a link that is an item of a menu. One that takes something away is in the color of errors, which hovers
// and is pressed with its tints behind it: checked pairs. A literal of its own, as two text colors in one class list
// would depend on the order of the stylesheet.
const COLOR_CLASSES: Record<MenuItemColor, string> = {
    neutral: LinkUtilities.getClasses('menu', true),
    error: `
        flex min-h-10 w-full cursor-pointer items-center gap-3 px-4 py-2 text-start text-body text-error no-underline transition
        hover:bg-error-tint
        focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-error
        active:bg-error-tint-pressed
        disabled:cursor-default disabled:opacity-50
        [&_svg]:size-[1.25em] [&_svg]:shrink-0
    `
};

/**
 * An action inside a `<ui-menu>`: `<ui-menu-item (click)="…">`. Clicking it closes the menu, with every menu it is in,
 * and returns focus to the trigger, before your click handler runs. Icons inside it are sized like in buttons.
 * With a submenu, `<ui-menu-item [submenu]="more">`, it opens that menu beside it instead.
 */
@Component({
    selector: 'ui-menu-item',
    templateUrl: './menu-item.component.html',
    imports: [IconComponent],
    host: {
        // no box of its own, so a click can only come from the button inside and bubble up to the handler of the
        // consumer. A disabled button gets no clicks at all.
        class: 'contents'
    }
})
export class MenuItemComponent {
    /**
     * Whether the action can't be chosen right now.
     */
    readonly disabled: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether the item is the chosen one of several, like the current mode of a theme switcher, which screen readers
     * announce as pressed. Unset for an item that is no choice. It shows by nothing else, so give the chosen item a
     * visible mark of your own, like a check.
     */
    readonly pressed: InputSignal<boolean | undefined> = input<boolean>();

    /**
     * The color of the item: neutral, or error for one that takes something away, like deleting. Neutral by default.
     */
    readonly color: InputSignal<MenuItemColor> = input<MenuItemColor>('neutral');

    /**
     * The menu the item opens beside it, a `<ui-menu>` inside of the menu of the item. Choosing the item then keeps
     * the menus open.
     */
    readonly submenu: InputSignal<MenuComponent | undefined> = input<MenuComponent>();

    /**
     * The menu the item is in, whose root it closes.
     */
    protected readonly menu: MenuComponent = inject(MenuComponent);

    /**
     * The icon that shows an item opens a submenu.
     */
    protected readonly submenuIcon: typeof faChevronRight = faChevronRight;

    /**
     * The classes of the button, which is drawn like a link that is an item of a menu, in its color.
     */
    protected readonly classes: Signal<string> = computed(() => COLOR_CLASSES[this.color()]);

    /**
     * Closes every menu the item is in, unless it opens a submenu.
     */
    // the root hides the submenus it holds first, each giving the focus back to the item that opened it, so it ends up
    // at the trigger of the root.
    protected close(): void {
        if (this.submenu() == undefined) {
            this.menu.root.close();
        }
    }
}