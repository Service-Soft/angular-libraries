import { computed, Directive, effect, inject, input, InputSignal, output, OutputEmitterRef, Signal, untracked } from '@angular/core';
import { isActive, IsActiveMatchOptions, Router } from '@angular/router';

import { NavLinkView } from './nav-link-view.model';

// the further routes of a link are active with the pages below them, whatever their query and fragment
const ACTIVE_ROUTE_OPTIONS: IsActiveMatchOptions = {
    paths: 'subset',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored'
};

/**
 * Marks the `<a>` of a link to a route of the app as the current page for screen readers and the styles of ui, with
 * `aria-current="page"`: on its route by its activeOptions, and on its activeRoutes with the pages below them.
 * `<a [routerLink]="link.routerLink" [ngxNavActive]="link" (activeChange)="...">`.
 */
@Directive({
    selector: '[ngxNavActive]',
    host: { '[attr.aria-current]': 'active() ? "page" : null' }
})
export class NavActiveDirective {
    /**
     * The link.
     */
    readonly link: InputSignal<NavLinkView | undefined> = input.required<NavLinkView | undefined>({ alias: 'ngxNavActive' });

    /**
     * Emits whether the link is the current page each time that changes.
     */
    readonly activeChange: OutputEmitterRef<boolean> = output<boolean>();

    private readonly router: Router = inject(Router);

    // one signal per route, created again only when the link changes
    private readonly routes: Signal<Signal<boolean>[]> = computed(() => {
        const link: NavLinkView | undefined = this.link();
        if (link?.routerLink == undefined) {
            return [];
        }
        const own: Signal<boolean> = isActive(
            this.router.createUrlTree([link.routerLink], { fragment: link.fragment }),
            this.router,
            link.activeOptions ?? ACTIVE_ROUTE_OPTIONS
        );
        return [own, ...(link.activeRoutes ?? []).map(route => isActive(route, this.router, ACTIVE_ROUTE_OPTIONS))];
    });

    /**
     * Whether the link is the current page.
     */
    readonly active: Signal<boolean> = computed(() => this.routes().some(route => route()));

    private wasActive: boolean = false;

    constructor() {
        // like routerLinkActive, it emits changes only, so an inactive link emits nothing at first
        effect(() => {
            const active: boolean = this.active();
            if (active !== this.wasActive) {
                this.wasActive = active;
                untracked(() => this.activeChange.emit(active));
            }
        });
    }
}