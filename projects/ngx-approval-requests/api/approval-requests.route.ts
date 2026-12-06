import { inject } from '@angular/core';
import { Route, UrlMatchResult, UrlSegment } from '@angular/router';

import { APPROVAL_REQUESTS_CONFIG } from './approval-requests-config.provider';

/**
 * Matches the list of the requests and a review opened over it, `''` and `<reviewPath>/:requestId` with `reviewPath` of
 * the config, as one route, so the list stays while a review opens and closes. Spread it into the route of the page of
 * the list: `{ ...APPROVAL_REQUESTS_ROUTE, loadComponent: ... }`. With withComponentInputBinding, the router sets
 * `requestId` of the page, which hands it to the list.
 */
export const APPROVAL_REQUESTS_ROUTE: Required<Pick<Route, 'matcher' | 'canMatch'>> = {
    // a matcher runs outside an injection context, so it takes any path of two segments, which canMatch checks
    matcher: (segments: UrlSegment[]): UrlMatchResult | null => {
        if (!segments.length) {
            return { consumed: [] };
        }
        const requestId: UrlSegment | undefined = segments[1];
        // eslint-disable-next-line unicorn/no-null -- a UrlMatcher answers null for a path it doesn't match
        return segments.length === 2 && requestId != undefined ? { consumed: segments, posParams: { requestId } } : null;
    },
    canMatch: [
        (_route: Route, segments: UrlSegment[]) => {
            return !segments.length || segments[0]?.path === inject(APPROVAL_REQUESTS_CONFIG).reviewPath;
        }
    ]
};