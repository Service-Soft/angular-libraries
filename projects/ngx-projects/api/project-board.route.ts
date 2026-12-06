import { inject } from '@angular/core';
import { Route, UrlMatchResult, UrlSegment } from '@angular/router';

import { PROJECTS_CONFIG } from './projects-config.provider';

/**
 * The board, which this file can't import, as the board imports the api.
 */
type TaskDialogHost = {
    /**
     * Whether the user may leave the task open over the board, after asking about changes that weren't saved.
     */
    resolveMayLeaveTask: () => Promise<boolean>
};

/**
 * Matches the board of a project and a task opened over it, `''` and `<taskPath>/:taskId` with `taskPath` of the config,
 * as one route, so the board stays while a task opens and closes. Spread it into the route of the board below the route
 * of the project: `{ ...PROJECT_BOARD_ROUTE, loadComponent: ... }`. With withComponentInputBinding, the router sets
 * `taskId` of the board. Leaving a task with changes that weren't saved, like for another task or with the back button
 * of the browser, asks first.
 */
export const PROJECT_BOARD_ROUTE: Required<Pick<Route, 'matcher' | 'canMatch' | 'canDeactivate'>> = {
    // a matcher runs outside an injection context, so it takes any path of two segments, which canMatch checks
    matcher: (segments: UrlSegment[]): UrlMatchResult | null => {
        if (!segments.length) {
            return { consumed: [] };
        }
        const taskId: UrlSegment | undefined = segments[1];
        // eslint-disable-next-line unicorn/no-null -- a UrlMatcher answers null for a path it doesn't match
        return segments.length === 2 && taskId != undefined ? { consumed: segments, posParams: { taskId } } : null;
    },
    canMatch: [(_route: Route, segments: UrlSegment[]) => !segments.length || segments[0]?.path === inject(PROJECTS_CONFIG).taskPath],
    // the router reuses the board for another task, and asks this with every change of the taskId as well
    canDeactivate: [async (board: TaskDialogHost) => await board.resolveMayLeaveTask()]
};