import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { afterNextRender, Component, DestroyRef, ElementRef, inject, Provider, Service } from '@angular/core';
import { provideRouter } from '@angular/router';
import { authInterceptor, AuthService, provideAuth } from '@service-soft/ngx-auth/auth';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { AddedPasskeyDevice, PasskeyTestingUtilities } from 'testing/passkey';
import { LoginMethods } from 'zibri-contract';

import { provideLoginConfig } from './login-config.provider';
import { LoginComponent } from './login.component';

// the login on its own, which most stories render.
const LOGIN_TEMPLATE: string = '<ngx-login />';

// the email the user of the stories logs in with.
const EMAIL: string = 'ada@example.com';

@Service()
class StoryAuthService extends AuthService {}

// zibri, as far as the login of a story gets: it refuses the password with the answer of the story.
function answerLoginWith(login: FakeAnswer): Provider {
    return HttpTestingUtilities.provideAnswers({ 'POST /api/auth/login': login, 'POST /api/auth/login/2fa/request': { status: 204 } });
}

// what zibri answers a refused request with.
function refuse(name: string, body: object = {}): FakeAnswer {
    return { status: 401, body: { status: 401, name, message: name, paragraphs: [name], ...body } };
}

// zibri with links to log in with, next to the password or in place of it, as the login methods of the story say.
function answerWithLoginMethods(loginMethods: LoginMethods): Provider {
    return HttpTestingUtilities.provideAnswers({
        'GET /api/auth/login-methods': { status: 200, body: loginMethods },
        'POST /api/auth/request-login-link': { status: 204 }
    });
}

// asks for a link once the login offers one, like a user would, so the story shows what the login says then.
@Component({
    selector: 'ngx-login-link-request',
    template: LOGIN_TEMPLATE,
    imports: [LoginComponent]
})
class LoginLinkRequestComponent {
    constructor() {
        const root: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        // the button only shows once the api answered its login methods
        const observer: MutationObserver = new MutationObserver(() => {
            if ([...root.querySelectorAll('button')].some(button => button.textContent.trim() === 'Email me a link')) {
                observer.disconnect();
                FormTestingUtilities.type(root, 'email', EMAIL);
                FormTestingUtilities.click(root, 'Email me a link');
            }
        });
        observer.observe(root, { childList: true, subtree: true });
        inject(DestroyRef).onDestroy(() => observer.disconnect());
    }
}

// the login on a device with passkeys, which the autofill of the email waits for. A browser without one, like the
// headless one of the AXE checks, refuses that request, which the login would show as a failure.
@Component({
    selector: 'ngx-login-with-passkey-device',
    template: LOGIN_TEMPLATE,
    imports: [LoginComponent]
})
class LoginWithPasskeyDeviceComponent {
    constructor() {
        // before the login renders, which starts the autofill
        const device: AddedPasskeyDevice = PasskeyTestingUtilities.addDevice({ autofill: true });
        inject(DestroyRef).onDestroy(() => device.remove());
    }
}

// logs in once the login shows, like a user would, so the story shows the step the login leads to.
@Component({
    selector: 'ngx-login-attempt',
    template: LOGIN_TEMPLATE,
    imports: [LoginComponent]
})
class LoginAttemptComponent {
    constructor() {
        const root: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        afterNextRender(() => {
            FormTestingUtilities.type(root, 'email', EMAIL);
            FormTestingUtilities.type(root, 'password', 'correct horse battery staple');
            FormTestingUtilities.click(root, 'Log in');
        });
    }
}

const meta: Meta<LoginComponent> = {
    title: 'Auth/Login',
    component: LoginComponent,
    decorators: [
        applicationConfig({
            providers: [
                provideRouter([]),
                provideHttpClient(withInterceptors([authInterceptor])),
                provideAuth(StoryAuthService, { apiUrl: '/api/auth', strategy: 'cookie' }),
                answerLoginWith({ status: 204 })
            ]
        })
    ],
    render: () => ({ template: '<ngx-login-attempt />', moduleMetadata: { imports: [LoginAttemptComponent] } })
};
export default meta;

type Story = StoryObj<LoginComponent>;

// the login as it opens, without logging in.
const renderLogin: Story['render'] = () => ({ template: LOGIN_TEMPLATE });

export const Default: Story = {
    render: renderLogin
};

export const WithPasskey: Story = {
    render: () => ({ template: '<ngx-login-with-passkey-device />', moduleMetadata: { imports: [LoginWithPasskeyDeviceComponent] } }),
    decorators: [
        applicationConfig({
            providers: [
                provideLoginConfig({
                    passkeyAuthenticator: 'passkey',
                    providers: [
                        { authenticator: 'google', label: 'Log in with Google' },
                        { authenticator: 'github', label: 'Log in with GitHub' }
                    ]
                }),
                // the challenge the autofill of the email waits with for a passkey of the device
                HttpTestingUtilities.provideAnswers({ 'POST /api/auth/login-options': { status: 200, body: { challenge: 'challenge-1' } } })
            ]
        })
    ]
};

export const WithLoginLink: Story = {
    render: renderLogin,
    decorators: [applicationConfig({ providers: [answerWithLoginMethods({ password: true, loginLink: true })] })]
};

export const LoginLinkOnly: Story = {
    render: renderLogin,
    decorators: [applicationConfig({ providers: [answerWithLoginMethods({ password: false, loginLink: true })] })]
};

export const LoginLinkSent: Story = {
    render: () => ({ template: '<ngx-login-link-request />', moduleMetadata: { imports: [LoginLinkRequestComponent] } }),
    decorators: [applicationConfig({ providers: [answerWithLoginMethods({ password: false, loginLink: true })] })]
};

export const PasskeyAsSecondFactor: Story = {
    decorators: [
        applicationConfig({
            providers: [answerLoginWith(refuse('SecondFactorRequiredError', { ticket: 'ticket-1', methods: ['passkey', 'otp'] }))]
        })
    ]
};

export const Refused: Story = {
    decorators: [
        applicationConfig({
            providers: [answerLoginWith(refuse('UnauthorizedError', { paragraphs: ['Wrong email or password.'] }))]
        })
    ]
};

export const SecondFactor: Story = {
    decorators: [
        applicationConfig({
            providers: [
                answerLoginWith(refuse('SecondFactorRequiredError', {
                    ticket: 'ticket-1',
                    methods: ['email', 'otp', 'recovery-code']
                }))
            ]
        })
    ]
};

export const NoUsableSecondFactor: Story = {
    decorators: [
        applicationConfig({
            providers: [answerLoginWith(refuse('SecondFactorRequiredError', { ticket: 'ticket-1', methods: ['hardware-token'] }))]
        })
    ]
};

export const Enrollment: Story = {
    decorators: [
        applicationConfig({
            providers: [answerLoginWith(refuse('SecondFactorRequiredError', { ticket: 'ticket-1', methods: [] }))]
        })
    ]
};

export const PasswordChange: Story = {
    decorators: [applicationConfig({ providers: [answerLoginWith(refuse('PasswordChangeRequiredError', { ticket: 'ticket-1' }))] })]
};
// a jwt login bound to the key of the browser, which every request proves. The login succeeds, the key stays in
// IndexedDB for the next visit.
export const WithDpop: Story = {
    decorators: [
        applicationConfig({
            providers: [
                provideAuth(StoryAuthService, { apiUrl: '/api/auth', strategy: 'jwt', dpop: true }),
                HttpTestingUtilities.provideAnswers({
                    'POST /api/auth/login': {
                        status: 200,
                        body: {
                            userId: 'user-1',
                            roles: [],
                            accessToken: { value: 'access-1', expirationDate: '2099-01-01T00:00:00.000Z' },
                            refreshToken: { value: 'refresh-1', expirationDate: '2099-01-01T00:00:00.000Z' }
                        }
                    },
                    'GET /api/auth/me': {
                        status: 200,
                        body: { id: 'user-1', email: EMAIL, memberships: [], platformPermissions: [] }
                    }
                })
            ]
        })
    ]
};