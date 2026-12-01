import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '@service-soft/ui/button';
import { LinkComponent } from '@service-soft/ui/link';

import { LoginLabels } from './login-config.model';
import { LOGIN_CONFIG } from './login-config.provider';

/**
 * The buttons of the form of the LoginComponent that asks for the email and the password, and the link to reset the
 * password: a login with the password, a link by email next to it or in its place, as the api offers them.
 */
@Component({
    selector: 'ngx-login-credentials-actions',
    templateUrl: './login-credentials-actions.component.html',
    imports: [ButtonComponent, LinkComponent, RouterLink],
    host: {
        class: 'contents'
    }
})
export class LoginCredentialsActionsComponent {
    /**
     * The texts of the login.
     */
    protected readonly labels: LoginLabels = inject(LOGIN_CONFIG).labels;

    /**
     * Whether the login takes a password.
     */
    readonly offersPassword: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the login mails a link to log in with.
     */
    readonly offersLoginLink: InputSignal<boolean> = input.required<boolean>();

    /**
     * The route of the page that resets the password, or undefined for none.
     */
    readonly requestPasswordResetRoute: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * Emits when the user asks for a link instead of logging in with the password.
     */
    readonly loginLinkRequested: OutputEmitterRef<void> = output<void>();
}