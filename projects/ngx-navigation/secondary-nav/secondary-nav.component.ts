import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, InputSignal, Signal, viewChild } from '@angular/core';
import { NavAnchorComponent } from '@service-soft/ngx-navigation/nav-element';
import { NavigationUtilities, NavLink } from '@service-soft/ngx-navigation/navigation';

import { SecondaryNavAppearance } from './secondary-nav-appearance.type';
import { SecondaryNavItem } from './secondary-nav-item.model';

// a tab reaches 1px below its item, onto the line, so its bar covers it. Were the line the border of the row, which
// scrolls sideways and so vertically as well, that pixel would reach past the inside of the row and scroll it by 1px.
// Each item draws the line below itself instead, and the row only the rest of it after the last one.
const LIST_CLASSES: Record<SecondaryNavAppearance, string> = {
    pills: 'relative flex gap-2 overflow-x-auto p-1',
    tabs: 'relative flex overflow-x-auto after:grow after:border-b after:border-outline-variant'
};

const ITEM_CLASSES: Record<SecondaryNavAppearance, string> = {
    pills: 'shrink-0',
    tabs: 'shrink-0 border-b border-outline-variant'
};

/**
 * A row of pills that link to the pages of a section, like the training, the teams and the news of a sport, below the
 * navbar or the heading of the section: `<ngx-secondary-nav label="Football" [links]="links" />`. The link of the
 * current page is filled and tells screen readers that it is the current one. With `appearance="tabs"` they are tabs
 * on a line instead, the current one marked by a bar below it.
 * Links that don't fit, like on a phone, scroll sideways in their row, and the current one is scrolled into view.
 */
@Component({
    selector: 'ngx-secondary-nav',
    templateUrl: './secondary-nav.component.html',
    imports: [NavAnchorComponent],
    host: {
        class: 'block'
    }
})
export class SecondaryNavComponent {
    private readonly injector: Injector = inject(Injector);

    private readonly list: Signal<ElementRef<HTMLElement>> = viewChild.required<ElementRef<HTMLElement>>('list');

    /**
     * What screen readers call the navigation, like the name of the section. Required, as it sits on a page with the
     * main navigation, which screen readers have to tell apart.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * The links to the pages of the section, in the order they show. Their condition says whether they show, like in
     * the navbar.
     */
    readonly links: InputSignal<NavLink[]> = input.required<NavLink[]>();

    /**
     * How the links look: pills, or tabs on a line.
     */
    readonly appearance: InputSignal<SecondaryNavAppearance> = input<SecondaryNavAppearance>('pills');

    /**
     * The classes of the row: pills apart from each other, tabs side by side on a line.
     */
    protected readonly listClasses: Signal<string> = computed(() => LIST_CLASSES[this.appearance()]);

    /**
     * The classes of each link of the row.
     */
    protected readonly itemClasses: Signal<string> = computed(() => ITEM_CLASSES[this.appearance()]);

    /**
     * The links that show, with the attributes of their `<a>`.
     */
    protected readonly items: Signal<SecondaryNavItem[]> = computed(() => NavigationUtilities.findShown(this.links(), this.injector)
        .map(link => ({ link, view: NavigationUtilities.getLinkView(link) })));

    /**
     * Scrolls the link of the current page into the middle of the row, once a link became the current one.
     * @param isCurrent - Whether the link that changed is the current page now.
     */
    // after the render, which only runs in the browser and has the layout. Only sideways: scrollIntoView would scroll the
    // page as well, to wherever the row is. The list is the offsetParent of its links. In right to left the offsets and
    // the scroll position count from the same edge, so the same formula holds.
    protected revealCurrent(isCurrent: boolean): void {
        if (!isCurrent) {
            return;
        }
        afterNextRender(() => {
            const list: HTMLElement = this.list().nativeElement;
            const current: HTMLElement | null = list.querySelector<HTMLElement>('[aria-current="page"]');
            if (current != undefined) {
                list.scrollLeft = current.offsetLeft - ((list.clientWidth - current.offsetWidth) / 2);
            }
        }, { injector: this.injector });
    }
}