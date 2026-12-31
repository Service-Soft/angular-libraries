import { booleanAttribute, Component, computed, inject, input, InputSignal, InputSignalWithTransform, Signal } from '@angular/core';
import { NAVIGATION_CONFIG, NavPositionGroups, NavRowLayout, NavRowWidth } from '@service-soft/ngx-navigation/navigation';

import { NavElementComponents } from './nav-element-components.model';
import { NavElementComponent } from './nav-element.component';
import { NavRowItem } from './nav-row-item.model';

// the whole window, or the width and the padding of a section of ui, so the row lines up with the content below it
const WIDTH_CLASSES: Record<NavRowWidth, string> = {
    full: 'min-h-16 px-4',
    content: 'mx-auto min-h-16 w-full max-w-section px-4 sm:px-6'
};

// a little space above and below, or a line above that separates the row from the rows above, with more space below it,
// so the content doesn't stick to the line
const DIVIDER_CLASSES: Record<'plain' | 'divider', string> = {
    plain: 'py-2',
    divider: 'border-t border-outline-variant pt-6 pb-2'
};

// groups that wrap below each other where they don't fit, or columns that line up at their top, see COLUMN_CLASSES
const LAYOUT_CLASSES: Record<NavRowLayout, string> = {
    groups: 'flex flex-wrap items-center gap-x-4 gap-y-2',
    columns: 'flex flex-wrap items-start gap-x-12 gap-y-8'
};

// every column starts at 15rem and grows by the same share, so they are equally wide and go below each other where they
// don't fit. A column is a box its element fills, so a component of your own takes the width of its column. A grid
// with auto-fit would need repeat() in an arbitrary class, which the linter keeps for tokens.
const COLUMN_CLASSES: string = 'flex grow basis-60 flex-col';

/**
 * The classes of the start, the center and the end of a row.
 */
type NavRowGroupClasses = Record<'start' | 'center' | 'end', string>;

// next to each other, the start and the end taking the same space, so the center is in the middle, or, without a
// center, the start as wide as its content and the end the rest of the row, so it wraps only where the row is full.
// Stacked, they go below each other and centered on a phone, where an empty one takes no line, and from sm on the same
// as next to each other
const GROUP_CLASSES: Record<'centered' | 'side' | 'stackedCentered' | 'stackedSide', NavRowGroupClasses> = {
    centered: {
        start: 'flex flex-1 flex-wrap items-center justify-start gap-2',
        center: 'flex flex-wrap items-center justify-center gap-2',
        end: 'flex flex-1 flex-wrap items-center justify-end gap-2'
    },
    side: {
        start: 'flex flex-wrap items-center justify-start gap-2',
        center: 'flex flex-wrap items-center justify-center gap-2',
        end: 'flex flex-1 flex-wrap items-center justify-end gap-2'
    },
    stackedCentered: {
        start: 'flex basis-full flex-wrap items-center justify-center gap-2 empty:hidden sm:flex-1 sm:basis-0 sm:justify-start',
        center: 'flex basis-full flex-wrap items-center justify-center gap-2 empty:hidden sm:basis-auto',
        end: 'flex basis-full flex-wrap items-center justify-center gap-2 empty:hidden sm:flex-1 sm:basis-0 sm:justify-end'
    },
    stackedSide: {
        start: 'flex basis-full flex-wrap items-center justify-center gap-2 empty:hidden sm:basis-auto sm:justify-start',
        center: 'flex basis-full flex-wrap items-center justify-center gap-2 empty:hidden sm:basis-auto',
        end: 'flex basis-full flex-wrap items-center justify-center gap-2 empty:hidden sm:flex-1 sm:basis-0 sm:justify-end'
    }
};

/**
 * A row of the navbar or the footer, with its elements at the start, in the center and at the end:
 * `<ngx-nav-row [groups]="groups" [components]="components" />`. What you put inside comes last at the end, like the
 * button that opens the drawer. The groups wrap below each other when they don't fit, instead of overflowing a narrow
 * screen, or, stacked, go below each other on a phone, centered. With the layout columns, the elements are columns of
 * the same width instead, like those of a footer. Its content spans the rowWidth of the navigation config.
 */
@Component({
    selector: 'ngx-nav-row',
    templateUrl: './nav-row.component.html',
    imports: [NavElementComponent],
    host: {
        '[class]': 'rowClasses()'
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
     * How the row lays out its elements: in groups at the start, in the center and at the end, or in columns of the same
     * width in that order.
     */
    readonly layout: InputSignal<NavRowLayout> = input<NavRowLayout>('groups');

    /**
     * Whether a line above the row separates it from the rows above, like the copyright from the columns of a footer.
     */
    readonly divider: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The classes of the row for its width, its layout and its divider.
     */
    protected readonly rowClasses: Signal<string> = computed(() => [
        WIDTH_CLASSES[this.width()],
        LAYOUT_CLASSES[this.layout()],
        DIVIDER_CLASSES[this.divider() ? 'divider' : 'plain']
    ].join(' '));

    /**
     * The classes of the start, the center and the end.
     */
    protected readonly groupClasses: Signal<NavRowGroupClasses> = computed(() => {
        const centered: boolean = this.groups().center.length > 0;
        if (this.stacked()) {
            return centered ? GROUP_CLASSES.stackedCentered : GROUP_CLASSES.stackedSide;
        }
        return centered ? GROUP_CLASSES.centered : GROUP_CLASSES.side;
    });

    /**
     * The classes of the box of a column, in place of the classes of its item, which lay out an element in a group.
     */
    protected readonly columnClasses: string = COLUMN_CLASSES;

    /**
     * The elements in the order of their columns: the start, the center, then the end.
     */
    protected readonly columnItems: Signal<NavRowItem[]> = computed(() => {
        const groups: NavPositionGroups<NavRowItem> = this.groups();
        return [...groups.start, ...groups.center, ...groups.end];
    });
}