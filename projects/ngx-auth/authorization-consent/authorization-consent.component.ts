import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, computed, ErrorHandler, inject, linkedSignal, PLATFORM_ID, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { ActivatedRoute, ParamMap } from '@angular/router';
import { AuthErrorUtilities, AuthService } from '@service-soft/ngx-auth/auth';
import { ServiceAccountsService } from '@service-soft/ngx-auth/service-accounts';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { FormComponent } from '@service-soft/ui/form';
import { InputOption } from '@service-soft/ui/input';
import { InputMultiSelectComponent } from '@service-soft/ui/input-multi-select';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { AuthorizationDecisionModel, PendingAuthorizationRequestModel, ServiceAccountModel } from 'zibri-contract';

import { AuthorizationConsentConfig } from './authorization-consent-config.model';
import { AUTHORIZATION_CONSENT_CONFIG } from './authorization-consent-config.provider';
import { AuthorizationConsentLabels } from './authorization-consent-labels.model';
import { AuthorizationConsentService } from './authorization-consent.service';

/**
 * The page the authorization server sends a person to when a client, like an AI assistant connecting over MCP, asks for
 * access: `{ path: 'connect', component: AuthorizationConsentComponent, canActivate: [loggedInGuard] }`, whose url is
 * the consentPageUrl of the authorization server. It reads the request from the query parameter
 * `authorizationRequestId`, and lets the person choose a service account that is a member of the tenant they act in and
 * the permissions the client gets, preselecting those the client asked for. Allowing grants the client an API key of
 * that account, which the API keys of the service accounts list and revoke, and denying refuses it. Either way the
 * browser goes back to the client. A client the authorization server refused before anyone could decide opens the page
 * with the query parameter `error`, which it says. It needs provideAuthorizationConsentConfig with the url of the
 * authorization server and the permissions, and provideServiceAccountsConfig with the url of the service accounts.
 */
@Component({
    selector: 'ngx-authorization-consent',
    templateUrl: './authorization-consent.component.html',
    imports: [ButtonComponent, CalloutComponent, FormComponent, InputMultiSelectComponent, InputSelectComponent, LoadingDirective],
    host: {
        class: 'block'
    }
})
export class AuthorizationConsentComponent {
    private readonly authService: AuthService = inject<AuthService>(AuthService);

    private readonly consentService: AuthorizationConsentService = inject(AuthorizationConsentService);

    private readonly serviceAccountsService: ServiceAccountsService = inject(ServiceAccountsService);

    private readonly document: Document = inject(DOCUMENT);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    // a server render knows no login, so it loads nothing
    private readonly inBrowser: boolean = isPlatformBrowser(inject(PLATFORM_ID));

    private readonly query: ParamMap = inject(ActivatedRoute).snapshot.queryParamMap;

    private readonly authorizationRequestId: string | null = this.query.get('authorizationRequestId');

    /**
     * The config, with the permissions to choose from.
     */
    protected readonly config: AuthorizationConsentConfig = inject(AUTHORIZATION_CONSENT_CONFIG);

    /**
     * The texts of the page.
     */
    protected readonly labels: AuthorizationConsentLabels = this.config.labels;

    /**
     * Whether the authorization server refused the client before anyone could decide. Only that it did shows: the
     * description in the url is not shown, since anyone can write a link to this page with any text in it.
     */
    protected readonly refused: boolean = this.query.has('error');

    private readonly pendingRequest: ResourceRef<PendingAuthorizationRequestModel | undefined> = resource({
        params: () => this.inBrowser && !this.refused && this.authorizationRequestId != undefined
            ? this.authorizationRequestId
            : undefined,
        loader: async ({ params }) => await this.consentService.resolvePendingRequest(params)
    });

    // loaded again in the tenant the user switches to, whose roles say which accounts are its members
    private readonly serviceAccounts: ResourceRef<ServiceAccountModel[] | undefined> = resource({
        params: () => this.inBrowser && !this.refused ? this.authService.activeTenantId() : undefined,
        loader: async () => await this.serviceAccountsService.resolveServiceAccounts()
    });

    /**
     * The request, once it loaded.
     */
    protected readonly request: Signal<PendingAuthorizationRequestModel | undefined> = computed(
        () => this.pendingRequest.hasValue() ? this.pendingRequest.value() : undefined
    );

    /**
     * The heading, with the name of the client once it is known.
     */
    protected readonly title: Signal<string> = computed(() => {
        const request: PendingAuthorizationRequestModel | undefined = this.request();
        return request == undefined ? this.labels.titleWithoutClient : this.labels.title(request.clientName);
    });

    /**
     * Whether the request or the service accounts are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.pendingRequest.isLoading() || this.serviceAccounts.isLoading());

    /**
     * Why the page shows no request: the authorization server refused the client, the request couldn't be loaded, or
     * the page was opened without one. Undefined otherwise.
     */
    protected readonly pageError: Signal<string | undefined> = computed(() => {
        if (this.refused) {
            return this.labels.refused;
        }
        return this.authorizationRequestId == undefined || this.pendingRequest.error() != undefined ? this.labels.loadingFailed : undefined;
    });

    /**
     * The service accounts that are members of the tenant the user acts in, which zibri only grants.
     */
    protected readonly serviceAccountOptions: Signal<InputOption<string>[]> = computed(() => {
        const serviceAccounts: ServiceAccountModel[] = this.serviceAccounts.hasValue() ? this.serviceAccounts.value() : [];
        return serviceAccounts
            .filter(serviceAccount => serviceAccount.tenantRoles.length > 0)
            .map(serviceAccount => ({ label: serviceAccount.name, value: serviceAccount.id }));
    });

    /**
     * Why nothing can be granted, empty while a service account can: the user acts in no tenant, the service accounts
     * couldn't be loaded, or none of them is a member of the tenant.
     */
    protected readonly refusal: Signal<string[]> = computed(() => {
        if (this.authService.activeTenantId() == undefined) {
            return [this.labels.noTenant];
        }
        const error: unknown = this.serviceAccounts.error();
        if (error != undefined) {
            return AuthErrorUtilities.findErrorParagraphs(error) ?? [this.labels.failed];
        }
        return this.serviceAccounts.hasValue() && this.serviceAccountOptions().length === 0 ? [this.labels.noServiceAccounts] : [];
    });

    /**
     * The service account the client acts as, preselected when there is only one.
     */
    protected readonly serviceAccountId: WritableSignal<string | undefined> = linkedSignal(() => {
        const options: InputOption<string>[] = this.serviceAccountOptions();
        return options.length === 1 ? options[0]?.value : undefined;
    });

    /**
     * The permissions the client gets, preselected with those it asked for that can be chosen.
     */
    protected readonly permissions: WritableSignal<string[]> = linkedSignal(() => (this.request()?.scope ?? [])
        .filter(permission => this.config.permissions.some(option => option.value === permission)));

    /**
     * Whether a decision is being sent, or was and the browser goes back to the client.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * Why the browser doesn't go back to the client after the decision, empty while nothing stands in the way.
     */
    private readonly error: WritableSignal<string[]> = signal([]);

    /**
     * Why nothing can be granted, and why the browser doesn't go back to the client.
     */
    protected readonly alerts: Signal<string[]> = computed(() => [...this.refusal(), ...this.error()]);

    /**
     * Read out by screen readers, like that the browser goes back to the client.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * Grants the client an API key of the chosen service account, in the tenant the user acts in.
     */
    protected async allow(): Promise<void> {
        const serviceAccountId: string | undefined = this.serviceAccountId();
        const tenantId: string | undefined = this.authService.activeTenantId();
        if (serviceAccountId == undefined || tenantId == undefined) {
            return;
        }
        await this.decide(async request => await this.consentService.consent(request.id, {
            serviceAccountId,
            tenantId,
            permissions: this.permissions()
        }));
    }

    /**
     * Refuses the client.
     */
    protected async deny(): Promise<void> {
        await this.decide(async request => await this.consentService.deny(request.id));
    }

    private async decide(send: (request: PendingAuthorizationRequestModel) => Promise<AuthorizationDecisionModel>): Promise<void> {
        const request: PendingAuthorizationRequestModel | undefined = this.request();
        if (request == undefined || this.saving()) {
            return;
        }
        this.saving.set(true);
        this.error.set([]);
        try {
            const decision: AuthorizationDecisionModel = await send(request);
            // stays saving: the buttons stay disabled until the browser left, or for good, as the request is decided
            if (!this.isRedirectToClient(decision.redirectUrl, request.redirectHost)) {
                this.error.set([this.labels.redirectRefused(request.redirectHost)]);
                return;
            }
            this.announcement.set(this.labels.redirecting(request.clientName));
            this.document.location.assign(decision.redirectUrl);
        }
        catch (error) {
            // a refused decision goes to the error handler, handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
            this.saving.set(false);
        }
    }

    // the page told the person where the access goes, so the browser only goes there: a url of another host, or one
    // like javascript:, would hand the code to someone the person never agreed to, or run in this application
    private isRedirectToClient(redirectUrl: string, redirectHost: string): boolean {
        if (!URL.canParse(redirectUrl)) {
            return false;
        }
        const url: URL = new URL(redirectUrl);
        return (url.protocol === 'https:' || url.protocol === 'http:') && url.host === redirectHost;
    }
}