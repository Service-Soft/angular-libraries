import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { Component, inject, input, InputSignal, OnInit, Provider, Service } from '@angular/core';
import { provideRouter, Router, RouterOutlet, withDisabledInitialNavigation } from '@angular/router';
import { authInterceptor, AuthService, provideAuth } from '@service-soft/ngx-auth/auth';
import { provideServiceAccountsConfig } from '@service-soft/ngx-auth/service-accounts';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { PendingAuthorizationRequestModel, ServiceAccountModel } from 'zibri-contract';

import { provideAuthorizationConsentConfig } from './authorization-consent-config.provider';
import { AuthorizationConsentComponent } from './authorization-consent.component';

@Service()
class StoryAuthService extends AuthService {}

const TENANT_ID: string = 'tenant-1';

const REQUEST_PATH: string = '/api/oauth/authorization-requests/request-1';

const ACCOUNTS_PATH: string = '/api/service-accounts';

// an assistant that asked for nothing in particular, like Claude does.
const REQUEST: PendingAuthorizationRequestModel = {
    id: 'request-1',
    clientId: 'https://assistant.example.com/oauth/metadata',
    clientName: 'Assistant',
    redirectHost: 'assistant.example.com',
    scope: [],
    expiresAt: '2026-12-04T10:10:00.000Z'
};

// the assistant and the support bot are members of the tenant, the importer acts by its own roles only.
const SERVICE_ACCOUNTS: ServiceAccountModel[] = [
    { id: 'assistant-id', name: 'assistant', roles: [], tenantRoles: ['member'], apiKeys: [] },
    { id: 'support-id', name: 'support', roles: [], tenantRoles: ['member'], apiKeys: [] },
    { id: 'importer-id', name: 'importer', roles: ['user'], tenantRoles: [], apiKeys: [] }
];

// what the AuthService finds in the browser when the app starts: a login of Ada, who acts in her team.
async function startLoggedIn(): Promise<object> {
    localStorage.setItem('authData', JSON.stringify({
        strategy: 'cookie',
        userId: 'user-1',
        roles: [],
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        activeTenantId: TENANT_ID,
        user: {
            id: 'user-1',
            email: 'ada@example.com',
            kind: 'person',
            memberships: [{ tenantId: TENANT_ID, permissions: [] }],
            platformPermissions: []
        }
    }));
    return await Promise.resolve({});
}

// zibri, as far as the page gets: the request and the service accounts.
function answerWith(request: FakeAnswer, serviceAccounts: ServiceAccountModel[]): Provider {
    return HttpTestingUtilities.provideAnswers({
        [`GET ${REQUEST_PATH}`]: request,
        [`GET ${ACCOUNTS_PATH}`]: { status: 200, body: serviceAccounts }
    });
}

// opens the page as the authorization server sends a person there.
@Component({
    selector: 'ngx-consent-link',
    template: '<router-outlet />',
    imports: [RouterOutlet]
})
class ConsentLinkComponent implements OnInit {
    readonly query: InputSignal<string> = input.required<string>();

    private readonly router: Router = inject(Router);

    ngOnInit(): void {
        void this.router.navigateByUrl(`/connect?${this.query()}`, { skipLocationChange: true });
    }
}

const meta: Meta<ConsentLinkComponent> = {
    title: 'Auth/Authorization consent',
    component: ConsentLinkComponent,
    loaders: [startLoggedIn],
    args: { query: 'authorizationRequestId=request-1' },
    decorators: [
        applicationConfig({
            providers: [
                // the page reads the request from its url, which the story opens itself instead of the url of storybook
                provideRouter([{ path: 'connect', component: AuthorizationConsentComponent }], withDisabledInitialNavigation()),
                provideHttpClient(withInterceptors([authInterceptor])),
                provideAuth(StoryAuthService, { apiUrl: '/api/auth', strategy: 'cookie' }),
                provideServiceAccountsConfig({ baseUrl: ACCOUNTS_PATH }),
                provideAuthorizationConsentConfig({
                    baseUrl: '/api/oauth',
                    permissions: [
                        { label: 'Read tasks', value: 'tasks.read' },
                        { label: 'Propose changes of tasks', value: 'tasks.propose' }
                    ]
                }),
                answerWith({ status: 200, body: REQUEST }, SERVICE_ACCOUNTS)
            ]
        })
    ]
};
export default meta;

type Story = StoryObj<ConsentLinkComponent>;

// two accounts are members of the tenant, so the person chooses one, and the permissions.
export const Request: Story = {};

// the only account that is a member of the tenant is chosen, and what the client asked for.
export const OneServiceAccount: Story = {
    decorators: [
        applicationConfig({
            providers: [answerWith({ status: 200, body: { ...REQUEST, scope: ['tasks.read'] } }, SERVICE_ACCOUNTS.slice(0, 1))]
        })
    ]
};

// no account is a member of the tenant, so the person can only deny.
export const NoServiceAccounts: Story = {
    decorators: [applicationConfig({ providers: [answerWith({ status: 200, body: REQUEST }, SERVICE_ACCOUNTS.slice(2))] })]
};

// the request expired or was decided in another tab.
export const Expired: Story = {
    decorators: [applicationConfig({ providers: [answerWith({ status: 404, body: { message: 'Not found' } }, SERVICE_ACCOUNTS)] })]
};

// the authorization server refused the client before anyone could decide.
export const Refused: Story = {
    args: { query: 'error=invalid_client' }
};