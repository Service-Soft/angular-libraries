import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Service } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthData, authInterceptor, AuthService, provideAuth } from '@service-soft/ngx-auth/auth';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { AcceptInvitationInput, CurrentUserProfile, InvitationTokenValidity, JwtAuthData, SecondFactorRequiredErrorBody } from 'zibri-contract';

import { AcceptInvitationComponent } from './accept-invitation.component';

const API: string = 'https://api.example.com/auth';
const HOUR: number = 3_600_000;

@Service()
class AppAuthService extends AuthService {}

@Component({ selector: 'ngx-page', template: '' })
class PageComponent {}

// a link of an invitation that works, to tenant-b.
const VALID: InvitationTokenValidity = {
    isValid: true,
    renewed: false,
    email: 'ada@example.com',
    tenantId: 'tenant-b',
    requiresLogin: true,
    declinable: true,
    withoutPassword: false
};

// an invitation that creates its account without a password, which accepting logs in.
const WITHOUT_PASSWORD: InvitationTokenValidity = { ...VALID, requiresLogin: false, withoutPassword: true };

const ADA: CurrentUserProfile = { id: 'user-1', email: 'Ada@example.com', kind: 'person', memberships: [{ tenantId: 'tenant-a', permissions: [] }], platformPermissions: [] };

// the account an invitation without a password created.
const NEW_MEMBER: CurrentUserProfile = { id: 'user-2', email: 'ada@example.com', kind: 'person', memberships: [{ tenantId: 'tenant-b', permissions: [] }], platformPermissions: [] };

// what zibri answers a login of the new account with.
function createJwtData(): JwtAuthData<string> {
    const expirationDate: string = new Date(Date.now() + HOUR).toISOString();
    return {
        userId: 'user-2',
        roles: ['user'],
        accessToken: { value: 'access-2', expirationDate },
        refreshToken: { value: 'refresh-2', expirationDate }
    };
}

// a jwt login of another visit, which the AuthService finds in the browser.
function storeLogin(user: CurrentUserProfile): void {
    const expirationDate: string = new Date(Date.now() + HOUR).toISOString();
    const login: AuthData<string> = {
        strategy: 'jwt',
        userId: user.id,
        roles: ['user'],
        expiresAt: expirationDate,
        user,
        activeTenantId: 'tenant-a',
        accessToken: { value: 'access-1', expirationDate },
        refreshToken: { value: 'refresh-1', expirationDate }
    };
    localStorage.setItem('authData', JSON.stringify(login));
}

// opens the link of the email, which zibri ends with the token.
async function open(validity: InvitationTokenValidity): Promise<[HTMLElement, RouterTestingHarness, HttpTestingController]> {
    TestBed.configureTestingModule({
        providers: [
            provideRouter([
                { path: 'accept-invitation/:token', component: AcceptInvitationComponent },
                { path: '**', component: PageComponent }
            ]),
            provideHttpClient(withInterceptors([authInterceptor])),
            provideHttpClientTesting(),
            provideAuth(AppAuthService, { apiUrl: API, strategy: 'jwt' })
        ]
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/accept-invitation/invitation-1');
    const backend: HttpTestingController = TestBed.inject(HttpTestingController);
    const verify: TestRequest = await expectRequest(backend, 'verify-invitation-token');
    expect(verify.request.body).toEqual({ token: 'invitation-1' });
    // zibri finds the invitation in every tenant, so the link names none, and needs no login
    expect(verify.request.headers.has('x-tenant-id')).toBe(false);
    expect(verify.request.headers.has('Authorization')).toBe(false);
    verify.flush(validity);
    await harness.fixture.whenStable();
    return [harness.fixture.nativeElement as HTMLElement, harness, backend];
}

async function expectRequest(backend: HttpTestingController, path: string): Promise<TestRequest> {
    return await vi.waitFor(() => backend.expectOne({ method: 'POST', url: `${API}/${path}` }));
}

async function findQuestion(): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => document.querySelector<HTMLDialogElement>('dialog[open]') ?? Promise.reject(new Error('no question yet')));
}

describe('AcceptInvitationComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
        for (const element of document.querySelectorAll('ui-dialog')) {
            element.remove();
        }
        localStorage.clear();
        TestBed.inject(HttpTestingController).verify();
    });

    test('accepts with the password of the account the invitation creates, and leads on to the login', async () => {
        const [root, harness, backend] = await open({ ...VALID, requiresLogin: false });
        await vi.waitFor(() => expect(root.textContent).toContain('You are invited as ada@example.com'));

        await vi.waitFor(() => expect(FormTestingUtilities.findInput(root, 'password')).not.toBeNull());
        FormTestingUtilities.type(root, 'password', 'correct horse battery staple');
        await harness.fixture.whenStable();
        FormTestingUtilities.click(root, 'Accept invitation');
        const accept: TestRequest = await expectRequest(backend, 'accept-invitation');
        expect(accept.request.body).toEqual({ token: 'invitation-1', password: 'correct horse battery staple' });
        accept.flush('', { status: 204, statusText: 'No Content' });

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('Your account is ready. Log in with your password.'));
        expect(FormTestingUtilities.findInput(root, 'password')).toBeNull();
        // the button the user pressed is gone, so the focus moves on to the login
        await vi.waitFor(() => expect(document.activeElement?.getAttribute('href')).toBe('/login'));
    });

    test('accepts an invitation without a password with one button, which logs the new account in', async () => {
        const [root, harness, backend] = await open(WITHOUT_PASSWORD);
        await vi.waitFor(() => expect(root.textContent).toContain('Accepting logs you in, without a password.'));
        expect(FormTestingUtilities.findInput(root, 'password')).toBeNull();

        FormTestingUtilities.click(root, 'Accept invitation');
        const accept: TestRequest = await expectRequest(backend, 'accept-invitation?strategy=jwt');
        const input: AcceptInvitationInput = { token: 'invitation-1' };
        expect(accept.request.body).toEqual(input);
        accept.flush(createJwtData());
        (await vi.waitFor(() => backend.expectOne(`${API}/me`))).flush(NEW_MEMBER);

        await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/'));
        const authService: AppAuthService = TestBed.inject(AppAuthService);
        expect(authService.loggedIn()).toBe(true);
        // the one membership of the new account
        expect(authService.activeTenantId()).toBe('tenant-b');
        await harness.fixture.whenStable();
    });

    test('has the new account enroll a second factor other than codes by email, when its login needs one', async () => {
        const [root, harness, backend] = await open(WITHOUT_PASSWORD);
        await vi.waitFor(() => expect(root.textContent).toContain('Accept invitation'));

        FormTestingUtilities.click(root, 'Accept invitation');
        const refusal: SecondFactorRequiredErrorBody = {
            status: 401,
            name: 'SecondFactorRequiredError',
            message: 'A second factor is required.',
            paragraphs: ['A second factor is required.'],
            ticket: 'ticket-1',
            methods: []
        };
        (await expectRequest(backend, 'accept-invitation?strategy=jwt')).flush(refusal, { status: 401, statusText: 'Unauthorized' });

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, 'h1')).toBe('Set up a second factor'));
        // the link of the invitation proved the mailbox already
        expect([...root.querySelectorAll('li')].map(item => item.textContent.trim()))
            .toEqual(['Authenticator app', 'Codes by text message', 'Passkeys']);
        FormTestingUtilities.click(root, 'Authenticator app');
        const enroll: TestRequest = await expectRequest(backend, 'login/2fa/registration/request?method=otp');
        expect(enroll.request.headers.get('x-login-ticket')).toBe('ticket-1');
        enroll.flush({ qrCodeUrl: 'otpauth://totp/Example:ada', secret: 'SECRET' });
        await vi.waitFor(() => expect(FormTestingUtilities.findInput(root, 'code')).not.toBeNull());
        FormTestingUtilities.type(root, 'code', '111111');
        await harness.fixture.whenStable();
        FormTestingUtilities.click(root, 'Turn on');
        (await expectRequest(backend, 'login/2fa/registration/confirm?strategy=jwt&method=otp')).flush(createJwtData());
        (await vi.waitFor(() => backend.expectOne(`${API}/me`))).flush(NEW_MEMBER);

        await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/'));
    });

    test('says that a link doesn\'t work, and that a new one was mailed when it was renewed', async () => {
        const [invalid] = await open({ isValid: false, renewed: false, requiresLogin: false, declinable: false, withoutPassword: false });
        await vi.waitFor(() => expect(invalid.textContent).toContain('This link doesn\'t work.'));
        expect(invalid.querySelector('button')).toBeNull();

        TestBed.resetTestingModule();
        const [renewed] = await open({ isValid: false, renewed: true, requiresLogin: false, declinable: false, withoutPassword: false });
        await vi.waitFor(() => expect(renewed.textContent).toContain('A new one was mailed to the invited address.'));
    });

    test('leads to the login and back while nobody is logged in, and declines without a login', async () => {
        const [root, harness, backend] = await open(VALID);

        await vi.waitFor(() => expect(root.textContent).toContain('Log in as the invited account to accept the invitation.'));
        const login: HTMLAnchorElement | null = root.querySelector('a');
        expect(decodeURIComponent(login?.getAttribute('href') ?? '')).toBe('/login?returnUrl=/accept-invitation/invitation-1');

        // declining can't be undone, so it asks first, and keeps the invitation when the user cancels
        FormTestingUtilities.click(root, 'Decline');
        let question: HTMLDialogElement = await findQuestion();
        expect(FormTestingUtilities.getText(question, 'h2')).toBe('Decline the invitation?');
        FormTestingUtilities.click(question, 'Cancel');
        await vi.waitFor(() => expect(document.querySelector('dialog[open]')).toBeNull());
        backend.expectNone({ method: 'POST', url: `${API}/decline-invitation` });

        FormTestingUtilities.click(root, 'Decline');
        question = await findQuestion();
        FormTestingUtilities.click(question, 'Decline');
        const decline: TestRequest = await expectRequest(backend, 'decline-invitation');
        expect(decline.request.body).toEqual({ token: 'invitation-1' });
        decline.flush('', { status: 204, statusText: 'No Content' });
        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('The invitation was declined.'));
        await harness.fixture.whenStable();
        // nothing to go on with, so the focus goes to the heading
        await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));
    });

    test('accepts with one button as the invited account, which then acts in the tenant of the invitation', async () => {
        storeLogin(ADA);
        const [root, harness, backend] = await open({ ...VALID, declinable: false });
        await vi.waitFor(() => expect(root.textContent).toContain('Accept invitation'));
        expect(root.textContent).not.toContain('Decline');

        FormTestingUtilities.click(root, 'Accept invitation');
        const accept: TestRequest = await expectRequest(backend, 'accept-invitation');
        expect(accept.request.body).toEqual({ token: 'invitation-1' });
        // with the login, but without the active tenant
        expect(accept.request.headers.get('Authorization')).toBe('Bearer access-1');
        expect(accept.request.headers.has('x-tenant-id')).toBe(false);
        accept.flush('', { status: 204, statusText: 'No Content' });
        const member: CurrentUserProfile = { ...ADA, memberships: [...ADA.memberships, { tenantId: 'tenant-b', permissions: ['invoices.read'] }] };
        (await vi.waitFor(() => backend.expectOne(`${API}/me`))).flush(member);

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('The invitation was accepted.'));
        const authService: AppAuthService = TestBed.inject(AppAuthService);
        expect(authService.activeTenantId()).toBe('tenant-b');
        expect(authService.hasPermission('invoices.read')).toBe(true);
        await harness.fixture.whenStable();
        await vi.waitFor(() => expect(document.activeElement?.getAttribute('href')).toBe('/'));
    });

    test('shows what zibri refused accepting for, and keeps the login', async () => {
        storeLogin(ADA);
        const [root, , backend] = await open(VALID);

        await vi.waitFor(() => expect(root.textContent).toContain('Accept invitation'));
        FormTestingUtilities.click(root, 'Accept invitation');
        (await expectRequest(backend, 'accept-invitation')).flush(
            { status: 401, name: 'UnauthorizedError', message: 'Link expired', paragraphs: ['Link expired'] },
            { status: 401, statusText: 'Unauthorized' }
        );

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="alert"]')).toBe('Link expired'));
        expect(TestBed.inject(AppAuthService).loggedIn()).toBe(true);
    });

    test('offers logging out to an account of another email, and leads to the login and back', async () => {
        storeLogin({ ...ADA, email: 'grace@example.com' });
        const [root, , backend] = await open(VALID);
        await vi.waitFor(() => expect(root.textContent).toContain('You are logged in with another account.'));
        expect(root.textContent).not.toContain('Accept invitation');

        FormTestingUtilities.click(root, 'Log out');
        (await expectRequest(backend, 'logout?strategy=jwt')).flush({});

        await vi.waitFor(() => expect(decodeURIComponent(TestBed.inject(Router).url)).toBe('/login?returnUrl=/accept-invitation/invitation-1'));
        expect(TestBed.inject(AppAuthService).loggedIn()).toBe(false);
    });
});