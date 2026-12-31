import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { EnvironmentProviders, ErrorHandler, inject, isDevMode, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EntityDefinitionCheckInputModel, EntityDefinitionCheckResultModel } from 'zibri-contract';

import { EntityDefinitionsConfig } from './entity-definitions-config.model';
import { ENTITY_DEFINITIONS_CONFIG } from './entity-definitions.provider';

/**
 * Checks at startup that the callbacks of the app fit the definitions the api serves, and that the app has every
 * component their custom fields name: it sends their names to
 * `POST <url>/check` of the `EntityDefinitionController` of `zibri/plugin/entity-forms`, like
 * `provideEntityDefinitionCheck('https://api.example.com/entity-definitions')`. Every callback a definition references
 * has to be one of the app, every callback of the app has to be referenced by one, and every component a custom field
 * names has to be one of the app. A component of the app no field names is no mistake. The app fails to start in dev
 * mode where they don't fit, naming them. Out of dev mode, it reports it to the ErrorHandler instead, and so it does
 * with an api it couldn't ask. An api that isn't reached, like while offline, keeps the app from nothing.
 *
 * Provide it in the providers of the app, beside provideEntityDefinitions with every set of callbacks and every
 * component: one provided only in a route or a component isn't known at startup.
 * @param url - The url of the controller of the api, without `/check`.
 * @returns The providers of the check at startup.
 */
export function provideEntityDefinitionCheck(url: string): EnvironmentProviders {
    return makeEnvironmentProviders([provideAppInitializer(async () => await validateEntityDefinitions(url))]);
}

/**
 * Validates that the callbacks of the app fit the definitions of the api, in an injection context.
 * @param url - The url of the controller of the api.
 * @throws An error naming what doesn't fit, in dev mode.
 */
async function validateEntityDefinitions(url: string): Promise<void> {
    const config: EntityDefinitionsConfig = inject(ENTITY_DEFINITIONS_CONFIG);
    const http: HttpClient = inject(HttpClient);
    const errorHandler: ErrorHandler = inject(ErrorHandler);
    const input: EntityDefinitionCheckInputModel = {
        callbacks: config.callbacks.flatMap(set => [...set.callbacks.keys()]),
        components: Object.keys(config.components)
    };
    let result: EntityDefinitionCheckResultModel;
    try {
        result = await firstValueFrom(http.post<EntityDefinitionCheckResultModel>(`${url}/check`, input));
    }
    catch (error) {
        if (!(error instanceof HttpErrorResponse) || error.status !== 0) {
            errorHandler.handleError(new Error(
                `The callbacks of the app couldn't be checked against the entity definitions of the api at ${url}/check. The api needs `
                + 'a controller extending EntityDefinitionController of zibri/plugin/entity-forms there, with its check route.',
                { cause: error }
            ));
        }
        return;
    }
    if (result.works) {
        return;
    }
    const error: Error = new Error(resolveMessage(result));
    if (isDevMode()) {
        throw error;
    }
    errorHandler.handleError(error);
}

/**
 * Resolves the message of callbacks and components that don't fit: the ones the api named, or where to find them when
 * it is in production, which names them only in its logs.
 * @param result - The answer of the api.
 * @returns The message.
 */
function resolveMessage(result: EntityDefinitionCheckResultModel): string {
    const lines: string[] = ['The callbacks or components of the app don\'t fit the entity definitions of the api.'];
    if (result.missingInFrontend == undefined && result.unreferenced == undefined && result.missingComponentsInFrontend == undefined) {
        lines.push('The logs of the api name them.');
    }
    if (result.missingInFrontend?.length) {
        lines.push(
            `Referenced by a definition, but none of the app: ${result.missingInFrontend.join(', ')}. Did you forget to define them `
            + 'with EntityCallbacksUtilities.define, or to add their set to provideEntityDefinitions?'
        );
    }
    if (result.unreferenced?.length) {
        lines.push(
            `Of the app, but referenced by no definition: ${result.unreferenced.join(', ')}. Did you forget to use them in a decorator `
            + 'of the api, or to remove them?'
        );
    }
    if (result.missingComponentsInFrontend?.length) {
        lines.push(
            `Named by a custom field of a definition, but no component of the app: ${result.missingComponentsInFrontend.join(', ')}. `
            + 'Did you forget to add them to the components of provideEntityDefinitions, or the provider of the library they are of?'
        );
    }
    return lines.join(' ');
}