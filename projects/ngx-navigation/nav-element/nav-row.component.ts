import { booleanAttribute, Component, computed, inject, input, InputSignal, InputSignalWithTransform, Signal } from '@angular/core';
import { NAVIGATION_CONFIG, NavPositionGroups, NavRowWidth } from '@service-soft/ngx-navigation/navigation';

import { NavElementComponents } from './nav-element-components.model';
import { NavElementComponent } from './nav-element.component';
import { NavRowItem } from './nav-row-item.model';

// the whole window, or the width and the padding of a section of ui, so the row lines up with the content below it
const WIDTH_CLASSES: Record<NavRowWidth, string> = {
    full: 'flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2',
    content: 'mx-auto flex min-h-16 w-full max-w-section flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6'
};

/**
 * The classes of the start, the center and the end of a row.
 */
type NavRowGroupClasses = Record<'start' | 'center' | 'end', string>;

// next to each other, the start and the end taking the space, or, stacked, below each other and centered on a phone,
// where an empty one takes no line
const GROUP_CLASSES: Record<'side' | 'stacked', NavRowGroupClasses> = {
    side: {
        start: 'flex flex-1 flex-wrap items-center justify-start gap-2',
        center: 'flex flex-wrap items-center justify-center gap-2',
        end: 'flex flex-1 flex-wrap items-center justify-end gap-2'
    },
    stacked: {
        start: 'flex basis-full flex-wrap items-center justify-center gap-2 empty:hidden sm:flex-1 sm:basis-0 sm:justify-start',
        center: 'flex basis-full flex-wrap items-center justify-center gap-2 empty:hidden sm:basis-auto',
        end: 'flex basis-full flex-wrap items-center justify-center gap-2 empty:hidden sm:flex-1 sm:basis-0 sm:justify-end'
    }
};

/**
 * A row of the navbar or the footer, with its elements at the start, in the center and at the end:
 * `<ngx-nav-row [groups]="groups" [components]="components" />`. What you put inside comes last at the end, like the
 * button that opens the drawer. The groups wrap below each other when they don't fit, instead of overflowing a narrow
 * screen, or, stacked, go below each other on a phone, centered. Its content spans the rowWidth of the navigation config.
 */
@Component({
    selector: 'ngx-nav-row',
    templateUrl: './nav-row.component.html',
    imports: [NavElementComponent],
    host: {
        '[class]': 'widthClasses()'
    }
})
export class NavRowComponent {
    /**
     * The elements of the row, by where in the row they are.
     */
    readonly groups: InputSignal<NavPositionGroups<NavRowItem>> = input.required<NavPositionGroups<NavRowItem>>();

    /**
     * The component that shows each type of element.
     */
    readonly components: InputSignal<Partial<NavElementComponents>> = input.required<Partial<NavElementComponents>>();

    /**
     * How wide the content of the row is. The default comes from provideNavigationConfig.
     */
    readonly width: InputSignal<NavRowWidth> = input<NavRowWidth>(inject(NAVIGATION_CONFIG).rowWidth);

    /**
     * Whether the start, the center and the end go below each other on a phone, centered, like the groups of a footer,
     * rather than keeping their side, like the title and the menu button of a navbar.
     */
    readonly stacked: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The classes of the row for its width.
     */
    protected readonly widthClasses: Signal<string> = computed(() => WIDTH_CLASSES[this.width()]);

    /**
     * The classes of the start, the center and the end.
     */
    protected readonly groupClasses: Signal<NavRowGroupClasses> = computed(() => GROUP_CLASSES[this.stacked() ? 'stacked' : 'side']);
}