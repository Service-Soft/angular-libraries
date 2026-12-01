import { afterNextRender, Component, inject, Injector, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AUTH_CONFIG, AuthErrorUtilities, AuthService, LoginResult } from '@service-soft/ngx-auth/auth';
import { LoginComponent, PendingLogin } from '@service-soft/ngx-auth/login';
import { ButtonComponent } from '@service-soft/ui/button';
import { FormComponent } from '@service-soft/ui/form';
import { InputStringComponent } from '@service-soft/ui/input-string';

import { LoginLinkLabels } from './login-link-config.model';
import { LOGIN_LINK_CONFIG } from './login-link-config.provider';

/**
 * The page a link to log in with opens, which logs in with it. The api adds the token to the link as the last segment,
 * like zibri to the loginLinkUrl of its LOGIN_LINK_OPTIONS, so its route reads it as the parameter token:
 * `{ path: 'login-link/:token', component: LoginLinkComponent, canActivate: [notLoggedInGuard] }`. It logs in once the
 * user presses its button, never when it loads, so a scanner of a mail provider that opens the link spends nothing.
 * When the login waits for a step, like a second factor or the first one of a user who has none, it continues with the
 * steps of the LoginComponent. Once logged in, it opens afterLogin of provideAuth. A link that doesn't work anymore shows
 * what the api answered, and offers to mail a new one. Its texts come from provideLoginLinkConfig, the ones of the
 * steps from provideLoginConfig.
 */
@Component({
    selector: 'ngx-login-link',
    templateUrl: './login-link.component.html',
    imports: [FormComponent, InputStringComponent, ButtonComponent, LoginComponent],
    host: {
        class: 'block'
    }
})
export class LoginLinkComponent {
    private readonly authService: AuthService = inject<AuthService>(AuthService);

    private readonly router: Router = inject(Router);

    private readonly injector: Injector = inject(Injector);

    private readonly afterLogin: string = inject(AUTH_CONFIG).routes.afterLogin;

    private readonly token: string | null = inject(ActivatedRoute).snapshot.paramMap.get('token');

    private readonly emailInput: Signal<InputStringComponent | undefined> = viewChild<InputStringComponent>('emailInput');

    // a second click while the request is on its way would spend the link twice.
    private sending: boolean = false;

    /**
     * The texts of the page.
     */
    protected readonly labels: LoginLinkLabels = inject(LOGIN_LINK_CONFIG).labels;

    /**
     * Whether the link doesn't work, which offers a new one instead of logging in.
     */
    protected readonly refused: WritableSignal<boolean> = signal(this.token == undefined);

    /**
     * The login the link started while it waits for a step, like a second factor.
     */
    protected readonly pendingLogin: WritableSignal<PendingLogin | undefined> = signal(undefined);

    /**
     * The email the user typed, for a new link.
     */
    protected readonly email: WritableSignal<string> = signal('');

    /**
     * What the api answered a refused request with, empty while nothing was refused.
     */
    protected readonly errorParagraphs: WritableSignal<string[]> = signal(this.token == undefined ? [this.labels.invalid] : []);

    /**
     * What the last request did, which screen readers announce.
     */
    protected readonly status: WritableSignal<string> = signal('');

    /**
     * Logs in with the link.
     */
    protected async login(): Promise<void> {
        const token: string | null = this.token;
        if (this.sending || token == undefined) {
            return;
        }
        this.sending = true;
        this.errorParagraphs.set([]);
        try {
            const result: LoginResult = await this.authService.loginWithLink(token);
            if (result.type === 'loggedIn') {
                await this.router.navigateByUrl(this.afterLogin);
                return;
            }
            // the link proved the mailbox, so a code by email is no second factor of this login
            this.pendingLogin.set({ result, emailCodesCount: false });
        }
        catch (error) {
            this.errorParagraphs.set(AuthErrorUtilities.findErrorParagraphs(error) ?? [this.labels.failed]);
            // without an answer, or for too many attempts, the link may still work
            if (!AuthErrorUtilities.isNetworkError(error) && !AuthErrorUtilities.isTooManyRequests(error)) {
                this.refused.set(true);
                // the button the user pressed is gone, and the focus with it
                afterNextRender(() => this.emailInput()?.focus(), { injector: this.injector });
            }
        }
        finally {
            this.sending = false;
        }
    }

    /**
     * Mails a new link to the email. Says that it is on its way whatever the api answers, which is the same for an
     * email without an account, unless it refused too many links.
     */
    protected async requestLoginLink(): Promise<void> {
        if (this.sending) {
            return;
        }
        this.sending = true;
        this.errorParagraphs.set([]);
        // screen readers announce the text again for a link asked for again
        this.status.set('');
        try {
            await this.authService.requestLoginLink(this.email());
            this.status.set(this.labels.loginLinkSent);
        }
        catch (error) {
            // any other refusal says as little as the answer for an unknown email, so it is not shown either
            if (AuthErrorUtilities.isTooManyRequests(error) || AuthErrorUtilities.isNetworkError(error)) {
                this.errorParagraphs.set(AuthErrorUtilities.findErrorParagraphs(error) ?? [this.labels.failed]);
                return;
            }
            this.status.set(this.labels.loginLinkSent);
        }
        finally {
            this.sending = false;
        }
    }
}