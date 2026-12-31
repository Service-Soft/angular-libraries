import { Component, computed, inject, Injector, input, InputSignal, Signal } from '@angular/core';
import { NavElementComponents, NavElementUtilities, NavRowComponent, NavRowItem } from '@service-soft/ngx-navigation/nav-element';
import { FooterRow, NavElement, NavigationUtilities, NavPositionGroups } from '@service-soft/ngx-navigation/navigation';

import { FooterColor } from './footer-color.type';
import { FooterConfig } from './footer-config.model';
import { FOOTER_CONFIG } from './footer-config.provider';
import { FooterRowView } from './footer-row-view.model';

// set by the angular cli and false in production builds, which then leave out everything it guards.
declare const ngDevMode: unknown;

// a theme color or inverse is a colored surface, which gives its rows the on- colors of it, or those of dark mode, so
// their links and texts keep their contrast. The line above it stays in the colors of the page, which it sets the
// footer apart from.
const FOOTER_CLASSES: string = 'flex flex-col gap-8 border-t border-outline-variant py-8';
const COLOR_CLASSES: Record<FooterColor, string> = {
    'surface-container': 'bg-surface-container text-on-surface',
    surface: 'bg-surface text-on-surface',
    primary: 'surface-primary',
    secondary: 'surface-secondary',
    inverse: 'surface-inverse'
};

/**
 * The footer of the app, built from rows of elements like the navbar, each shown by the component for its type:
 * `<ngx-footer [rows]="footerRows" [components]="{ text: NavTextComponent, link: NavLinkComponent }" />`. On a narrow
 * screen the elements of a row wrap below each other. A row with the layout columns shows its elements as columns of the
 * same width, like the business, its opening hours and its contact. Its background is the container color of the page
 * by default, or the one of color, like a dark footer. Unset inputs fall back to the values provided with
 * provideFooterConfig.
 */
@Component({
    selector: 'ngx-footer',
    templateUrl: './footer.component.html',
    imports: [NavRowComponent],
    host: {
        class: 'block'
    }
})
export class FooterComponent {
    private readonly injector: Injector = inject(Injector);

    private readonly config: FooterConfig = inject(FOOTER_CONFIG);

    /**
     * The rows of the footer.
     */
    readonly rows: InputSignal<FooterRow[]> = input.required<FooterRow[]>();

    /**
     * The component that shows each type of element the rows have, like `{ link: NavLinkComponent }`, or one of your
     * own. Only these end up in the bundle. Development builds throw for a type of the rows without a component, and
     * for a component no element of the rows needs.
     */
    readonly components: InputSignal<Partial<NavElementComponents>> = input.required<Partial<NavElementComponents>>();

    /**
     * The background: the container color of the page, its surface, a theme color, or inverse, a dark footer in both
     * modes. The default comes from provideFooterConfig.
     */
    readonly color: InputSignal<FooterColor> = input<FooterColor>(this.config.color);

    /**
     * The classes of the footer, with those of its color.
     */
    protected readonly classes: Signal<string> = computed(() => `${FOOTER_CLASSES} ${COLOR_CLASSES[this.color()]}`);

    /**
     * The rows as they show: the elements of each whose condition holds, by where in the row they are, its layout and
     * its divider.
     */
    protected readonly rowViews: Signal<FooterRowView[]> = computed(() => {
        if (typeof ngDevMode === 'undefined' || ngDevMode) {
            NavElementUtilities.validateComponents(this.components(), this.rows().flatMap(row => row.elements), 'The footer');
        }
        return this.rows().map(row => {
            const groups: NavPositionGroups<NavElement> = NavigationUtilities.groupByPosition(
                NavigationUtilities.findShown(row.elements, this.injector)
            );
            return {
                groups: {
                    start: this.getRowItems(groups.start),
                    center: this.getRowItems(groups.center),
                    end: this.getRowItems(groups.end)
                },
                layout: row.layout ?? 'groups',
                divider: row.divider ?? false
            };
        });
    });

    private getRowItems(elements: NavElement[]): NavRowItem[] {
        return elements.map(element => ({ element, classes: 'flex items-center' }));
    }
}