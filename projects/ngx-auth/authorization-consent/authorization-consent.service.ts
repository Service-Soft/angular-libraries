import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthorizationConsentModel, AuthorizationDecisionModel, PendingAuthorizationRequestModel } from 'zibri-contract';

import { AuthorizationConsentConfig } from './authorization-consent-config.model';
import { AUTHORIZATION_CONSENT_CONFIG } from './authorization-consent-config.provider';

/**
 * Sends the requests of the consent page to the authorization server at the baseUrl of
 * provideAuthorizationConsentConfig: `GET /authorization-requests/:authorizationRequestId` for the request of a client,
 * and `POST /authorization-requests/:authorizationRequestId/consent` and `.../deny` for the decision of the person. It
 * answers the models of zibri-contract. It needs HttpClient, from provideHttpClient, with the interceptor of
 * provideAuth, which sends the login and asks for a second factor when the api wants one.
 */
@Service()
export class AuthorizationConsentService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: AuthorizationConsentConfig = inject(AUTHORIZATION_CONSENT_CONFIG);

    /**
     * Loads a request of a client that waits for a person to decide. Rejects with 404 once it expired or was decided.
     * @param authorizationRequestId - The id the page was opened with.
     * @returns The request.
     */
    async resolvePendingRequest(authorizationRequestId: string): Promise<PendingAuthorizationRequestModel> {
        return await firstValueFrom(this.http.get<PendingAuthorizationRequestModel>(this.resolveUrl(authorizationRequestId)));
    }

    /**
     * Grants the client of a request an API key of a service account. The api asks for a second factor or a recent login
     * first, which the interceptor of provideAuth asks the user for.
     * @param authorizationRequestId - The id of the request.
     * @param consent - The service account, the tenant and the permissions.
     * @returns Where the browser goes back to the client.
     */
    async consent(authorizationRequestId: string, consent: AuthorizationConsentModel): Promise<AuthorizationDecisionModel> {
        const url: string = this.resolveUrl(authorizationRequestId, 'consent');
        return await firstValueFrom(this.http.post<AuthorizationDecisionModel>(url, consent));
    }

    /**
     * Refuses the client of a request.
     * @param authorizationRequestId - The id of the request.
     * @returns Where the browser goes back to the client.
     */
    async deny(authorizationRequestId: string): Promise<AuthorizationDecisionModel> {
        return await firstValueFrom(this.http.post<AuthorizationDecisionModel>(this.resolveUrl(authorizationRequestId, 'deny'), {}));
    }

    private resolveUrl(...segments: string[]): string {
        const base: string | undefined = this.config.baseUrl;
        if (base == undefined) {
            throw new Error('The AuthorizationConsentService needs the url of the routes of the authorization server of your api. '
                + 'Add provideAuthorizationConsentConfig({ baseUrl }) to the providers of your app.');
        }
        return [base, 'authorization-requests', ...segments.map(segment => encodeURIComponent(segment))].join('/');
    }
}