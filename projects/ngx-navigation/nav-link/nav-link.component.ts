import { Component, computed, inject, input, InputSignal, Signal } from '@angular/core';
import { NavAnchorComponent, NavElementLayout } from '@service-soft/ngx-navigation/nav-element';
import { NAVIGATION_CONFIG, NavHideText, NavigationConfig, NavigationUtilities, NavLink, NavLinkAppearance, NavLinkView } from '@service-soft/ngx-navigation/navigation';

/**
 * Shows a link as an item of the navigation, over the full width in the drawer: the component for links in the
 * components of the navbar and the footer, `{ link: NavLinkComponent }`. It marks the current page as linkAppearance of
 * provideNavigationConfig says.
 */
@Component({
    selector: 'ngx-nav-link',
    templateUrl: './nav-link.component.html',
    imports: [NavAnchorComponent],
    host: {
        class: 'contents'
    }
})
export class NavLinkComponent {
    /**
     * The link.
     */
    readonly element: InputSignal<NavLink> = input.required<NavLink>();

    /**
     * Whether it is in a row or in the drawer.
     */
    readonly layout: InputSignal<NavElementLayout> = input.required<NavElementLayout>();

    /**
     * How the link marks the current page.
     */
    protected readonly appearance: NavLinkAppearance = inject<NavigationConfig>(NAVIGATION_CONFIG).linkAppearance;

    /**
     * The attributes of the link.
     */
    protected readonly link: Signal<NavLinkView> = computed(() => NavigationUtilities.getLinkView(this.element()));

    /**
     * Up to which width only the icon shows: in a row, while the drawer lists the names below each other.
     */
    protected readonly hideText: Signal<NavHideText | undefined> = computed(() => {
        return this.layout() === 'row' ? this.element().hideText : undefined;
    });
}