import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Service } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { authInterceptor, AuthService, provideAuth } from '@service-soft/ngx-auth/auth';
import { FormTestingUtilities } from 'testing/form';
import { HttpTestingUtilities } from 'testing/http';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { CurrentUserProfile, ErrorResponseBody, JwtAuthData, LoginLinkCredentials, LoginMethods, RequestLoginLinkInput, SecondFactorRequiredErrorBody } from 'zibri-contract';

import { LoginLinkComponent } from './login-link.component';

const API: string = 'https://api.example.com/auth';
const HOUR: number = 3_600_000;

@Service()
class AppAuthService extends AuthService {}

@Component({ selector: 'ngx-page', template: '' })
class PageComponent {}

const ADA: CurrentUserProfile = { id: 'user-1', email: 'ada@example.com', kind: 'person', memberships: [], platformPermissions: [] };

// what zibri answers a link that expired.
const EXPIRED: ErrorResponseBody = {
    status: 401,
    name: 'UnauthorizedError',
    message: 'This login link expired. Ask for a new one.',
    paragraphs: ['This login link expired. Ask for a new one.']
};

function createJwtData(): JwtAuthData<string> {
    const expirationDate: string = new Date(Date.now() + HOUR).toISOString();
    return {
        userId: 'user-1',
        roles: ['user'],
        accessToken: { value: 'access-1', expirationDate },
        refreshToken: { value: 'refresh-1', expirationDate }
    };
}

// what zibri answers a login by a link that waits for a second factor, of the methods that count for it.
function requireSecondFactor(methods: string[]): SecondFactorRequiredErrorBody {
    return {
        status: 401,
        name: 'SecondFactorRequiredError',
        message: 'A second factor is required.',
        paragraphs: ['A second factor is required.'],
        ticket: 'ticket-1',
        methods
    };
}

// opens the link of the email, which zibri ends with the token.
async function open(): Promise<[HTMLElement, RouterTestingHarness, HttpTestingController]> {
    TestBed.configureTestingModule({
        providers: [
            provideRouter([
                { path: 'login-link/:token', component: LoginLinkComponent },
                { path: '**', component: PageComponent }
            ]),
            provideHttpClient(withInterceptors([authInterceptor])),
            provideHttpClientTesting(),
            provideAuth(AppAuthService, { apiUrl: API, strategy: 'jwt' })
        ]
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/login-link/link-1');
    await harness.fixture.whenStable();
    return [harness.fixture.nativeElement as HTMLElement, harness, TestBed.inject(HttpTestingController)];
}

async function expectRequest(backend: HttpTestingController, method: string, path: string): Promise<TestRequest> {
    return await vi.waitFor(() => backend.expectOne({ method, url: `${API}/${path}` }));
}

// presses the button of the page, which sends the token of the link.
async function logIn(root: HTMLElement, backend: HttpTestingController): Promise<TestRequest> {
    FormTestingUtilities.click(root, 'Log in');
    const login: TestRequest = await expectRequest(backend, 'POST', 'login?authenticator=login-link&strategy=jwt');
    const credentials: LoginLinkCredentials = { token: 'link-1' };
    expect(login.request.body).toEqual(credentials);
    return login;
}

async function answerCurrentUser(backend: HttpTestingController): Promise<void> {
    (await expectRequest(backend, 'GET', 'me')).flush(ADA);
}

describe('LoginLinkComponent', () => {
    afterEach(() => {
        localStorage.clear();
        TestBed.inject(HttpTestingController).verify();
    });

    test('logs in with the link only once the button is pressed, and opens afterLogin', async () => {
        const [root, , backend] = await open();
        expect(FormTestingUtilities.getText(root, 'h1')).toBe('Log in');
        // a scanner of a mail provider that opens the link spends nothing
        backend.expectNone(() => true);

        (await logIn(root, backend)).flush(createJwtData());
        await answerCurrentUser(backend);

        await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/'));
        expect(TestBed.inject(AppAuthService).loggedIn()).toBe(true);
    });

    test('shows the message zibri refuses an expired link with, and mails a new one', async () => {
        const [root, harness, backend] = await open();

        (await logIn(root, backend)).flush(EXPIRED, { status: 401, statusText: 'Unauthorized' });

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="alert"]')).toBe('This login link expired. Ask for a new one.'));
        expect(root.textContent).not.toContain('Log in with the link');
        // the button the user pressed is gone, so the focus moves on to the email of a new link
        await vi.waitFor(() => expect(document.activeElement).toBe(FormTestingUtilities.findInput(root, 'email')));
        expect(TestBed.inject(AppAuthService).loggedIn()).toBe(false);

        FormTestingUtilities.type(root, 'email', 'ada@example.com');
        await harness.fixture.whenStable();
        FormTestingUtilities.click(root, 'Email me a new link');
        const request: TestRequest = await expectRequest(backend, 'POST', 'request-login-link');
        const input: RequestLoginLinkInput = { email: 'ada@example.com' };
        expect(request.request.body).toEqual(input);
        HttpTestingUtilities.flushNoContent(request);

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="status"]'))
            .toBe('If that email has an account, a new link to log in is on its way.'));
        expect(FormTestingUtilities.getText(root, '[role="alert"]')).toBe('');
    });

    test('shows the message of too many links, and keeps the button of a link zibri didn\'t answer', async () => {
        const [root, harness, backend] = await open();

        // without an answer, the link may still work
        (await logIn(root, backend)).error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="alert"]')).toBe('Something went wrong. Please try again.'));
        (await logIn(root, backend)).flush(EXPIRED, { status: 401, statusText: 'Unauthorized' });
        await vi.waitFor(() => expect(FormTestingUtilities.findInput(root, 'email')).not.toBeNull());

        FormTestingUtilities.type(root, 'email', 'ada@example.com');
        await harness.fixture.whenStable();
        FormTestingUtilities.click(root, 'Email me a new link');
        const tooMany: ErrorResponseBody = { status: 429, name: 'TooManyRequestsError', message: 'Too many', paragraphs: ['Too many attempts. Try again in a minute.'] };
        (await expectRequest(backend, 'POST', 'request-login-link')).flush(tooMany, { status: 429, statusText: 'Too Many Requests' });

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="alert"]')).toBe('Too many attempts. Try again in a minute.'));
        expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('');
    });

    test('continues with the second factor the login waits for, and opens afterLogin', async () => {
        const [root, harness, backend] = await open();

        (await logIn(root, backend)).flush(requireSecondFactor(['otp']), { status: 401, statusText: 'Unauthorized' });

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, 'h1')).toBe('Confirm it\'s you'));
        expect(document.activeElement).toBe(FormTestingUtilities.findInput(root, 'code'));
        FormTestingUtilities.type(root, 'code', '123456');
        await harness.fixture.whenStable();
        FormTestingUtilities.click(root, 'Confirm');
        const confirm: TestRequest = await expectRequest(backend, 'POST', 'login/2fa/confirm?strategy=jwt');
        expect(confirm.request.headers.get('x-login-ticket')).toBe('ticket-1');
        expect(confirm.request.headers.get('x-authorization-otp')).toBe('123456');
        confirm.flush(createJwtData());
        await answerCurrentUser(backend);

        await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/'));
    });

    test('has a user without a second factor enroll one other than codes by email, and goes back to the login', async () => {
        const [root, harness, backend] = await open();

        (await logIn(root, backend)).flush(requireSecondFactor([]), { status: 401, statusText: 'Unauthorized' });

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, 'h1')).toBe('Set up a second factor'));
        // the link proved the mailbox already
        expect([...root.querySelectorAll('li')].map(item => item.textContent.trim()))
            .toEqual(['Authenticator app', 'Codes by text message', 'Passkeys']);

        // like after the ticket ran out: the login asks the api how to log in, which is with a link only here
        FormTestingUtilities.click(root, 'Back');
        const loginMethods: LoginMethods = { password: false, loginLink: true };
        (await expectRequest(backend, 'GET', 'login-methods')).flush(loginMethods);
        await vi.waitFor(() => expect(FormTestingUtilities.findInput(root, 'password')).toBeNull());
        await harness.fixture.whenStable();
        expect(FormTestingUtilities.getText(root, 'h1')).toBe('Log in');
        expect(root.textContent).toContain('Email me a link');
    });
});