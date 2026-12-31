import { Injector, runInInjectionContext } from '@angular/core';
import { Route, Router } from '@angular/router';

import { NavConditional } from './nav-conditional.model';
import { NavElement } from './nav-element.type';
import { NavLinkView } from './nav-link-view.model';
import { NavLink } from './nav-link.model';
import { NavMenuElement } from './nav-menu.model';
import { NavPositionGroups } from './nav-position-groups.model';
import { NavRouteCondition } from './nav-route-condition.type';
import { NavRoute } from './nav-route.model';
import { NavRoutesSource } from './nav-routes-source.model';
import { NavTarget } from './nav-target.type';
import { NAVIGATION_CONFIG } from './navigation-config.provider';

declare const ngDevMode: unknown;

/**
 * Utilities for the routes the navigation links to.
 */
export abstract class NavigationUtilities {
    /**
     * Collects the routes that are defined in the elements of the navbar and the footer, including the ones in menus,
     * for the router: `provideRouter(NavigationUtilities.resolveRoutes({ navbarRows, footerRows, routes }))`. A path that
     * is there several times is kept once, the first time it comes, like the router would use it.
     * @param source - The rows and the routes that are in no element.
     * @returns The routes, those of the navbar first, then those of the footer, then the others.
     */
    static resolveRoutes(source: NavRoutesSource): Route[] {
        const elements: NavElement[] = [...source.navbarRows ?? [], ...source.footerRows ?? []].flatMap(row => row.elements);
        const routes: Route[] = [...NavigationUtilities.findRoutes(elements), ...source.routes ?? []];
        const paths: Set<string | undefined> = new Set();
        return routes.filter(route => {
            if (paths.has(route.path)) {
                return false;
            }
            paths.add(route.path);
            return true;
        });
    }

    /**
     * Gets the absolute url of a route, for a routerLink: '/orders' for the route or the path 'orders'.
     * @param route - The route, or its path.
     * @returns The url.
     */
    static getUrl(route: NavRoute | string): string {
        const path: string = typeof route === 'string' ? route : route.path;
        return path.startsWith('/') ? path : `/${path}`;
    }

    /**
     * Gets the attributes of the `<a>` of a link. A link to a route with pages below it, its `children` or
     * `loadChildren`, is the current page on them as well, any other only on its own. Development builds throw for
     * activeRoutes with a parameter, like 'boards/:id', which never match.
     * @param target - Where the link goes.
     * @returns A routerLink for a route of the app, an href for another site.
     */
    static getLinkView(target: NavTarget): NavLinkView {
        const newTab: Pick<NavLinkView, 'target' | 'rel'> = target.openInNewTab === true
            ? { target: '_blank', rel: 'noopener noreferrer' }
            : {};
        if ('url' in target) {
            return { href: target.url, ...newTab };
        }
        if (target.activeRoutes != undefined && (typeof ngDevMode === 'undefined' || ngDevMode)) {
            NavigationUtilities.validateActiveRoutes(target.activeRoutes);
        }
        // a route given by its path alone says nothing about pages below it, like the start page '', which every url
        // would be below
        const hasPagesBelow: boolean = typeof target.route !== 'string'
            && (target.route.children != undefined || target.route.loadChildren != undefined);
        return {
            routerLink: NavigationUtilities.getUrl(target.route),
            fragment: target.fragment,
            activeOptions: {
                paths: hasPagesBelow ? 'subset' : 'exact',
                queryParams: 'ignored',
                matrixParams: 'ignored',
                fragment: target.fragment == undefined ? 'ignored' : 'exact'
            },
            ...target.activeRoutes == undefined
                ? {}
                : { activeRoutes: target.activeRoutes.map(route => NavigationUtilities.getUrl(route)) },
            ...newTab
        };
    }

    /**
     * Finds the elements whose condition holds, running each in the injection context of the given injector, and, for
     * a link to a route of the app, the routeCondition of the NavigationConfig for that route and its parents. Called in
     * a computed, it follows the signals the conditions read.
     * @param elements - The elements.
     * @param injector - What the conditions inject from.
     * @returns The elements to show.
     */
    static findShown<T extends NavConditional>(elements: T[], injector: Injector): T[] {
        return elements.filter(element => (element.condition == undefined || runInInjectionContext(injector, element.condition))
            && NavigationUtilities.isRouteShown(element, injector));
    }

    /**
     * Groups the elements of a row by where in the row they are, at the start when they don't say.
     * @param elements - The elements of the row.
     * @returns The elements at the start, in the center and at the end, each in their order.
     */
    static groupByPosition<T extends Pick<NavElement, 'position'>>(elements: T[]): NavPositionGroups<T> {
        return {
            start: elements.filter(element => element.position == undefined || element.position === 'start'),
            center: elements.filter(element => element.position === 'center'),
            end: elements.filter(element => element.position === 'end')
        };
    }

    // an active route is matched as the url it is written as, so ':id' would have to be in the url literally. Matching the
    // segments of parameters would need a matcher of its own beside the one of the router, while the route above them,
    // like 'boards', already is the current page on every board below it.
    private static validateActiveRoutes(activeRoutes: (NavRoute | string)[]): void {
        for (const route of activeRoutes) {
            const path: string = typeof route === 'string' ? route : route.path;
            if (path.split('/').some(segment => segment.startsWith(':'))) {
                throw new Error(`The active route "${path}" has a parameter, which activeRoutes don't match. `
                    + 'Use the route above it instead, which is active with the pages below it.');
            }
        }
    }

    private static findRoutes(elements: (NavElement | NavMenuElement)[]): NavRoute[] {
        return elements.flatMap(element => {
            switch (element.type) {
                case 'menu': {
                    return NavigationUtilities.findRoutes(element.elements);
                }
                case 'link': {
                    return NavigationUtilities.findRoute(element);
                }
                case 'title':
                case 'image': {
                    return NavigationUtilities.findRoute(element.link);
                }
                case 'button':
                case 'text':
                case 'custom': {
                    return [];
                }
            }
        });
    }

    private static isRouteShown(element: NavConditional, injector: Injector): boolean {
        if (!NavigationUtilities.isLink(element) || !('route' in element)) {
            return true;
        }
        // a path is looked up in the routes of the router, like the router would match it, with the parents whose guards
        // run as well. A path the routes don't have, like one with parameters, shows.
        const routes: Route[] = typeof element.route === 'string'
            ? NavigationUtilities.findRouteChain(injector.get(Router).config, NavigationUtilities.getUrl(element.route).slice(1))
            : [element.route];
        const routeCondition: NavRouteCondition = injector.get(NAVIGATION_CONFIG).routeCondition;
        return routes.every(route => runInInjectionContext(injector, () => routeCondition(route)));
    }

    private static isLink(element: NavConditional): element is NavLink {
        return 'type' in element && element.type === 'link';
    }

    // the route of the path and its parents, the outermost first. Only children that are loaded already are known.
    private static findRouteChain(routes: Route[], path: string, parentPath: string = ''): Route[] {
        for (const route of routes) {
            const routePath: string = [parentPath, route.path ?? ''].filter(part => part.length).join('/');
            const leadsToPath: boolean = !routePath.length || path === routePath || path.startsWith(`${routePath}/`);
            if (route.path === '**' || route.matcher != undefined || !leadsToPath) {
                continue;
            }
            const children: Route[] = NavigationUtilities.findRouteChain(route.children ?? [], path, routePath);
            if (children.length) {
                return [route, ...children];
            }
            if (path === routePath) {
                return [route];
            }
        }
        return [];
    }

    private static findRoute(target: NavTarget | undefined): NavRoute[] {
        return target == undefined || !('route' in target) || typeof target.route === 'string' ? [] : [target.route];
    }
}