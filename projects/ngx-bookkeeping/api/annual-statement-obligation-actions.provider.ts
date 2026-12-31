import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { EnvironmentProviders, ErrorHandler, inject, InjectionToken, makeEnvironmentProviders, PLATFORM_ID, provideEnvironmentInitializer } from '@angular/core';
import { BookkeepingObligationKindModel } from 'zibri-contract';

import { AnnualStatementObligationAction } from './annual-statement-obligation-action.model';
import { BookkeepingService } from './bookkeeping.service';

/**
 * What the annual statement offers for the obligations of the api instead of marking them as done by hand, none
 * unless provideAnnualStatementObligationActions registers some.
 */
export const ANNUAL_STATEMENT_OBLIGATION_ACTIONS: InjectionToken<AnnualStatementObligationAction[]> = new InjectionToken<
    AnnualStatementObligationAction[]
>('ANNUAL_STATEMENT_OBLIGATION_ACTIONS', { providedIn: 'root', factory: () => [] });

/**
 * Registers what the annual statement offers for obligations of the api, each by the conformance and the name the api
 * gives it: a button that opens a dialog, in place of the input of the day it was done on. Once the dialog closes,
 * however it closes, the annual statement loads the obligations again, so their status and the day each was done on
 * are those of the api.
 *
 * ```ts
 * provideAnnualStatementObligationActions({
 *     conformance: 'hgb-corporation',
 *     name: 'disclosure',
 *     label: 'Disclose',
 *     loadDialog: async () => (await import('./disclosure-dialog.component')).DisclosureDialogComponent
 * })
 * ```
 *
 * An action may also be a function that resolves it, which runs in an injection context, like
 * `resolveEBilanzObligationAction` of `@service-soft/ngx-bookkeeping/e-bilanz-action`, which files the E-Bilanz in its
 * dialog, loaded only once it opens:
 *
 * ```ts
 * provideAnnualStatementObligationActions(resolveEBilanzObligationAction)
 * ```
 *
 * Provide every action in one call, where the books are provided, like the providers of the app or of the route of the
 * books: once that injector is created, it asks the api of its books for their obligations with actions of their
 * conformance (`obligationKindsRoute` of zibri), and tells the ErrorHandler of each that has no action here, which the
 * app couldn't offer otherwise, as it does of an api it couldn't ask. The actions of a parent injector are kept, and
 * one registered here replaces the one of the same conformance and name.
 * @param registered - The actions, or the functions that resolve them.
 * @returns The providers of ANNUAL_STATEMENT_OBLIGATION_ACTIONS and of the check.
 */
export function provideAnnualStatementObligationActions(
    ...registered: (AnnualStatementObligationAction | (() => AnnualStatementObligationAction))[]
): EnvironmentProviders {
    return makeEnvironmentProviders([
        {
            provide: ANNUAL_STATEMENT_OBLIGATION_ACTIONS,
            useFactory: (): AnnualStatementObligationAction[] => {
                const actions: AnnualStatementObligationAction[] = registered.map(
                    action => typeof action === 'function' ? action() : action
                );
                const parent: AnnualStatementObligationAction[] = inject(
                    ANNUAL_STATEMENT_OBLIGATION_ACTIONS,
                    { skipSelf: true, optional: true }
                ) ?? [];
                const isReplaced: (action: AnnualStatementObligationAction) => boolean = action => actions
                    .some(candidate => candidate.conformance === action.conformance && candidate.name === action.name);
                return [...parent.filter(action => !isReplaced(action)), ...actions];
            }
        },
        // rather than an initializer of the app, which a route doesn't run, so it checks the books of the route there.
        // Nothing waits for it, so it tells the ErrorHandler rather than throwing.
        provideEnvironmentInitializer(() => {
            void validateObligationActions();
        })
    ]);
}

/**
 * Validates that every obligation of the api with actions of its conformance has an action registered, in an
 * injection context, and tells the ErrorHandler of those without one.
 */
async function validateObligationActions(): Promise<void> {
    // checked once in the browser, not while the page is rendered on the server
    if (!isPlatformBrowser(inject(PLATFORM_ID))) {
        return;
    }
    const actions: AnnualStatementObligationAction[] = inject(ANNUAL_STATEMENT_OBLIGATION_ACTIONS);
    const bookkeepingService: BookkeepingService = inject(BookkeepingService);
    const errorHandler: ErrorHandler = inject(ErrorHandler);
    let kinds: BookkeepingObligationKindModel[];
    try {
        kinds = await bookkeepingService.findObligationKinds();
    }
    catch (error) {
        // an api that isn't reached, like while offline, keeps the app from nothing: the annual statement says it for
        // an obligation without its action as well
        if (!(error instanceof HttpErrorResponse) || error.status !== 0) {
            // only a missing route is the api's: anything else is told by its cause
            const hint: string = error instanceof HttpErrorResponse && error.status === 404
                ? ' The bookkeeping controller of the api needs obligationKindsRoute, from zibri 3.5 on.'
                : '';
            errorHandler.handleError(new Error(
                'The obligations of the api with actions of their conformance couldn\'t be loaded to check that each has an action of '
                + `provideAnnualStatementObligationActions.${hint}`,
                { cause: error }
            ));
        }
        return;
    }
    const missing: BookkeepingObligationKindModel[] = kinds
        .filter(kind => !actions.some(action => action.conformance === kind.conformance && action.name === kind.name));
    if (!missing.length) {
        return;
    }
    const names: string = missing.map(kind => `${kind.conformance}/${kind.name}`).join(', ');
    const error: Error = new Error(
        `The api has obligations with actions of their conformance the app registered no action for: ${names}. Register one for each `
        + 'with provideAnnualStatementObligationActions where the books are provided, like resolveEBilanzObligationAction of '
        + '@service-soft/ngx-bookkeeping/e-bilanz-action for the E-Bilanz.'
    );
    errorHandler.handleError(error);
}