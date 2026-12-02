import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, inject, input, InputSignal, OnInit, Provider, Service } from '@angular/core';
import { provideRouter, Router, RouterOutlet, withDisabledInitialNavigation } from '@angular/router';
import { authInterceptor, AuthService, provideAuth } from '@service-soft/ngx-auth/auth';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { ErrorResponseBody, SecondFactorRequiredErrorBody } from 'zibri-contract';

import { LoginLinkComponent } from './login-link.component';

@Service()
class StoryAuthService extends AuthService {}

// zibri, as far as the page gets: it answers the login with the link with the answer of the story.
function answerLoginWith(login: FakeAnswer): Provider {
    return HttpTestingUtilities.provideAnswers({ 'POST /api/auth/login': login, 'POST /api/auth/request-login-link': { status: 204 } });
}

// what zibri answers a link that expired.
const EXPIRED: ErrorResponseBody = {
    status: 401,
    name: 'UnauthorizedError',
    message: 'This login link expired. Ask for a new one.',
    paragraphs: ['This login link expired. Ask for a new one.']
};

// what zibri answers a login by a link that waits for a second factor, of the methods the user enrolled.
function requireSecondFactor(methods: string[]): FakeAnswer {
    const body: SecondFactorRequiredErrorBody = {
        status: 401,
        name: 'SecondFactorRequiredError',
        message: 'A second factor is required.',
        paragraphs: ['A second factor is required.'],
        ticket: 'ticket-1',
        methods
    };
    return { status: 401, body };
}

// opens the link of the email, and presses what the story says once it shows, like a user would.
@Component({
    selector: 'ngx-login-link-opener',
    template: '<router-outlet />',
    imports: [RouterOutlet]
})
class LoginLinkOpenerComponent implements OnInit {
    private readonly router: Router = inject(Router);

    private readonly root: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly destroyRef: DestroyRef = inject(DestroyRef);

    readonly logIn: InputSignal<boolean> = input(false);

    readonly requestNewLink: InputSignal<boolean> = input(false);

    ngOnInit(): void {
        let loggedIn: boolean = false;
        // the button and the form only show once the page rendered, and the answer of zibri came
        const observer: MutationObserver = new MutationObserver(() => {
            if (this.logIn() && !loggedIn && this.root.querySelector('button') != undefined) {
                loggedIn = true;
                FormTestingUtilities.click(this.root, 'Log in');
            }
            if (this.requestNewLink() && FormTestingUtilities.findInput(this.root, 'email') != undefined) {
                observer.disconnect();
                FormTestingUtilities.type(this.root, 'email', 'ada@example.com');
                FormTestingUtilities.click(this.root, 'Email me a new link');
            }
        });
        observer.observe(this.root, { childList: true, subtree: true });
        this.destroyRef.onDestroy(() => observer.disconnect());
        void this.router.navigateByUrl('/login-link/story-token', { skipLocationChange: true });
    }
}

const meta: Meta<LoginLinkOpenerComponent> = {
    title: 'Auth/Login link',
    component: LoginLinkOpenerComponent,
    decorators: [
        applicationConfig({
            providers: [
                // the page reads the token from its route, which the story opens itself instead of the url of storybook
                provideRouter([{ path: 'login-link/:token', component: LoginLinkComponent }], withDisabledInitialNavigation()),
                provideHttpClient(withInterceptors([authInterceptor])),
                provideAuth(StoryAuthService, { apiUrl: '/api/auth', strategy: 'cookie' }),
                answerLoginWith({ status: 401, body: EXPIRED })
            ]
        })
    ]
};
export default meta;

type Story = StoryObj<LoginLinkOpenerComponent>;

export const Default: Story = {};

export const Expired: Story = {
    args: { logIn: true }
};

export const NewLinkRequested: Story = {
    args: { logIn: true, requestNewLink: true }
};

export const SecondFactor: Story = {
    args: { logIn: true },
    decorators: [applicationConfig({ providers: [answerLoginWith(requireSecondFactor(['otp', 'recovery-code']))] })]
};

// a user without a second factor, whose account needs one: codes by email don't count after a link.
export const Enrollment: Story = {
    args: { logIn: true },
    decorators: [applicationConfig({ providers: [answerLoginWith(requireSecondFactor([]))] })]
};