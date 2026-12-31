import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Service } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { authInterceptor, AuthService, loggedInGuard, provideAuth } from '@service-soft/ngx-auth/auth';
import { provideServiceAccountsConfig } from '@service-soft/ngx-auth/service-accounts';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { PendingAuthorizationRequestModel, ServiceAccountModel } from 'zibri-contract';

import { provideAuthorizationConsentConfig } from './authorization-consent-config.provider';
import { AuthorizationConsentComponent } from './authorization-consent.component';

const API: string = 'https://api.example.com';
const OAUTH: string = `${API}/oauth`;
const ACCOUNTS: string = `${API}/service-accounts`;
const TENANT_ID: string = 'tenant-1';
const HOUR: number = 3_600_000;

// the errors the ErrorHandler of the app got.
let errors: unknown[];

@Service()
class AppAuthService extends AuthService {}

// a client that asked for reading tasks and for a permission the page doesn't offer. It is answered on the host of the
// test, whose page then only changes its hash instead of leaving the test.
const REQUEST: PendingAuthorizationRequestModel = {
    id: 'request-1',
    clientId: 'https://client.example.com/oauth/metadata',
    clientName: 'Assistant',
    redirectHost: document.location.host,
    scope: ['tasks.read', 'users.delete'],
    expiresAt: '2026-12-04T10:10:00.000Z'
};

// the assistant is a member of the tenant, the importer acts by its own roles only.
const IMPORTER: ServiceAccountModel = { id: 'importer-id', name: 'importer', roles: ['user'], tenantRoles: [], apiKeys: [] };

const SERVICE_ACCOUNTS: ServiceAccountModel[] = [
    { id: 'assistant-id', name: 'assistant', roles: [], tenantRoles: ['member'], apiKeys: [] },
    IMPORTER
];

// the url of the client with a hash, on the host of the test
function getRedirectUrl(hash: string): string {
    return `${document.location.origin}${document.location.pathname}${hash}`;
}

function inMs(ms: number): string {
    return new Date(Date.now() + ms).toISOString();
}

/**
 * Opens the page for a user logged in with tokens, who acts in a tenant, as the authorization server sends them there.
 * @param query - The query of the url, as the authorization server adds it.
 * @param actsInTenant - Whether the user acts in a tenant.
 * @returns The element and the backend.
 */
async function open(query: string, actsInTenant: boolean = true): Promise<[HTMLElement, HttpTestingController]> {
    localStorage.setItem('authData', JSON.stringify({
        strategy: 'jwt',
        userId: 'user-1',
        roles: [],
        expiresAt: inMs(24 * HOUR),
        accessToken: { value: 'access-1', expirationDate: inMs(HOUR) },
        refreshToken: { value: 'refresh-1', expirationDate: inMs(24 * HOUR) },
        activeTenantId: actsInTenant ? TENANT_ID : undefined
    }));
    errors = [];
    TestBed.configureTestingModule({
        providers: [
            ErrorHandlerTestingUtilities.provideErrorList(errors),
            provideRouter([{ path: 'connect', component: AuthorizationConsentComponent, canActivate: [loggedInGuard] }]),
            provideHttpClient(withInterceptors([authInterceptor])),
            provideHttpClientTesting(),
            provideAuth(AppAuthService, { apiUrl: `${API}/auth`, strategy: 'jwt' }),
            provideServiceAccountsConfig({ baseUrl: ACCOUNTS }),
            provideAuthorizationConsentConfig({
                baseUrl: OAUTH,
                permissions: [{ label: 'Read tasks', value: 'tasks.read' }, { label: 'Write tasks', value: 'tasks.write' }]
            })
        ]
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create(`/connect?${query}`);
    return [harness.fixture.nativeElement as HTMLElement, TestBed.inject(HttpTestingController)];
}

/**
 * Opens the page for the request, and answers it and the service accounts.
 * @param serviceAccounts - The service accounts the api answers.
 * @returns The element and the backend.
 */
async function openRequest(serviceAccounts: ServiceAccountModel[] = SERVICE_ACCOUNTS): Promise<[HTMLElement, HttpTestingController]> {
    const [root, backend] = await open('authorizationRequestId=request-1');
    const request: TestRequest = await vi.waitFor(() => backend.expectOne(`${OAUTH}/authorization-requests/request-1`));
    expect(request.request.headers.get('authorization')).toBe('Bearer access-1');
    request.flush(REQUEST);
    const accounts: TestRequest = backend.expectOne(ACCOUNTS);
    expect(accounts.request.headers.get('x-tenant-id')).toBe(TENANT_ID);
    accounts.flush(serviceAccounts);
    await vi.waitFor(() => expect(FormTestingUtilities.getText(root, 'h1')).toBe('Connect Assistant'));
    return [root, backend];
}

describe('AuthorizationConsentComponent', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
        localStorage.clear();
    });

    test('grants the account that is a member of the tenant what the client asked for, and goes back to the client', async () => {
        const [root, backend] = await openRequest();

        expect(root.textContent).toContain(`You are sent back to ${REQUEST.redirectHost} afterwards.`);
        // the importer is no member of the tenant, so the assistant is the only one and chosen
        await vi.waitFor(() => expect(root.querySelector<HTMLSelectElement>('select[name="serviceAccount"]')?.value).not.toBe(''));
        FormTestingUtilities.click(root, 'Allow');
        const consent: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'POST', url: `${OAUTH}/authorization-requests/request-1/consent` }));
        // only what the client asked for that the page offers
        expect(consent.request.body).toEqual({ serviceAccountId: 'assistant-id', tenantId: TENANT_ID, permissions: ['tasks.read'] });
        consent.flush({ redirectUrl: getRedirectUrl('#granted') });

        await vi.waitFor(() => expect(document.location.hash).toBe('#granted'));
        expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('Returning to Assistant…');
    });

    test('denies the client, and goes back to it', async () => {
        const [root, backend] = await openRequest();

        FormTestingUtilities.click(root, 'Deny');
        const deny: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'POST', url: `${OAUTH}/authorization-requests/request-1/deny` }));
        deny.flush({ redirectUrl: getRedirectUrl('#denied') });

        await vi.waitFor(() => expect(document.location.hash).toBe('#denied'));
    });

    test.each([
        ['of another host', 'https://attacker.example.com/callback#refused'],
        ['that runs a script', 'javascript:document.location.hash=\'#refused\''],
        ['that is relative', '#refused']
    ])('stays and says so when the address to go back to is one %s', async (_, redirectUrl) => {
        const [root, backend] = await openRequest();

        FormTestingUtilities.click(root, 'Deny');
        (await vi.waitFor(() => backend.expectOne({ method: 'POST', url: `${OAUTH}/authorization-requests/request-1/deny` }))).flush({ redirectUrl });

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, 'form [role="alert"] p')).toBe(
            `Your decision was saved, but you weren't sent back, because the address to return to isn't on ${REQUEST.redirectHost}. Start connecting the app again.`
        ));
        expect(document.location.hash).not.toBe('#refused');
        expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('');
        // the request is decided, so nothing can be sent again
        expect([...root.querySelectorAll<HTMLButtonElement>('button')]
            .filter(button => ['Allow', 'Deny'].includes(button.textContent.trim()))
            .map(button => button.disabled)).toEqual([true, true]);
    });

    test('offers nothing to grant while the user acts in no tenant, and loads no service accounts', async () => {
        const [root, backend] = await open('authorizationRequestId=request-1', false);
        (await vi.waitFor(() => backend.expectOne(`${OAUTH}/authorization-requests/request-1`))).flush(REQUEST);

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, 'form [role="alert"]')).toContain('Choose the tenant the app acts in first.'));
        expect(root.querySelector('select[name="serviceAccount"]')).toBeNull();
        expect(root.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
        expect(root.querySelector<HTMLButtonElement>('button[type="button"]')?.disabled).toBe(false);
        backend.expectNone(ACCOUNTS);
    });

    test('hands a refused consent to the error handler, and lets the user try again', async () => {
        const [root, backend] = await openRequest();

        await vi.waitFor(() => expect(root.querySelector<HTMLSelectElement>('select[name="serviceAccount"]')?.value).not.toBe(''));
        FormTestingUtilities.click(root, 'Allow');
        (await vi.waitFor(() => backend.expectOne({ method: 'POST', url: `${OAUTH}/authorization-requests/request-1/consent` }))).flush(
            { name: 'ForbiddenError', message: 'You may not do this.', paragraphs: ['You may not do this.'] },
            { status: 403, statusText: 'Forbidden' }
        );

        await vi.waitFor(() => expect(errors).toEqual([expect.objectContaining({ status: 403 })]));
        expect(root.querySelector('form [role="alert"]')).toBeNull();
        expect(root.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(false);
    });

    test('offers only denying when no service account is a member of the tenant', async () => {
        const [root] = await openRequest([IMPORTER]);

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, 'form [role="alert"]')).toContain('No service account is a member'));
        expect(root.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
        expect(root.querySelector<HTMLButtonElement>('button[type="button"]')?.disabled).toBe(false);
    });

    test('says that the request expired or was decided', async () => {
        const [root, backend] = await open('authorizationRequestId=request-1');
        (await vi.waitFor(() => backend.expectOne(`${OAUTH}/authorization-requests/request-1`))).flush(
            { name: 'NotFoundError', message: 'Not found', paragraphs: ['Not found'] },
            { status: 404, statusText: 'Not Found' }
        );
        backend.expectOne(ACCOUNTS).flush(SERVICE_ACCOUNTS);

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="alert"]')).toContain('It may have expired'));
        expect(root.querySelector('form')).toBeNull();
    });

    test('says that the client was refused, without the text of the link, and loads nothing', async () => {
        const [root] = await open('error=invalid_client&error_description=Call%20us%20at%20this%20number');

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="alert"]')).toContain('isn\'t one this application allows'));
        expect(root.textContent).not.toContain('Call us');
        expect(FormTestingUtilities.getText(root, 'h1')).toBe('Connect an app');
    });
});