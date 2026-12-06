import { NavRoute } from './nav-route.model';

/**
 * Where a link inside the app goes.
 */
export type NavRouteTarget = {
    /**
     * The route, as its path like 'orders', or as the whole route, which NavigationUtilities.resolveRoutes then
     * collects for the router.
     */
    route: NavRoute | string,
    /**
     * The id of a section of the page to scroll to, without the '#'.
     */
    fragment?: string,
    /**
     * Whether the link opens in a new tab.
     */
    openInNewTab?: boolean,
    /**
     * Further routes on which the link is the current page as well, with the pages below them, like the tasks a board
     * opens below its own route, where the link of the board is exact so it isn't the current page of the pages beside it.
     * They are matched as they are written, so a route with a parameter, like 'boards/:id', never matches: use the route
     * above it, 'boards'. Development builds throw for one.
     */
    activeRoutes?: (NavRoute | string)[]
};