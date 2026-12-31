import { afterNextRender, Component, computed, ErrorHandler, inject, LOCALE_ID, Signal, signal, WritableSignal } from '@angular/core';
import { AuthService } from '@service-soft/ngx-auth/auth';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { ListComponent, ListItemComponent } from '@service-soft/ui/list';
import { UserLogin } from 'zibri-contract';

import { SessionRow } from './session-row.model';
import { SessionsLabels } from './sessions-config.model';
import { SESSIONS_CONFIG } from './sessions-config.provider';

/**
 * Where the logged in user is logged in, for the page of their account, the most recently used first: ends one login,
 * like on a device that went missing, or every login, each from the question that confirms it. What the api refuses goes
 * to the ErrorHandler of the app. Its heading is a h2, below the heading of that page.
 * Its texts come from provideSessionsConfig.
 */
@Component({
    selector: 'ngx-sessions',
    templateUrl: './sessions.component.html',
    imports: [ButtonComponent, ListComponent, ListItemComponent],
    host: {
        class: 'block'
    }
})
export class SessionsComponent {
    private readonly authService: AuthService = inject<AuthService>(AuthService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly dateFormat: Intl.DateTimeFormat = new Intl.DateTimeFormat(
        inject(LOCALE_ID),
        { dateStyle: 'medium', timeStyle: 'short' }
    );

    // the logins, undefined until zibri answered.
    private readonly logins: WritableSignal<UserLogin[] | undefined> = signal(undefined);

    // a second click while a request is on its way would send it twice.
    private sending: boolean = false;

    /**
     * The texts.
     */
    protected readonly labels: SessionsLabels = inject(SESSIONS_CONFIG).labels;

    /**
     * What the last action did, which screen readers announce.
     */
    protected readonly status: WritableSignal<string> = signal('');

    /**
     * The logins, as the user reads them.
     */
    protected readonly rows: Signal<SessionRow[]> = computed(() => (this.logins() ?? []).map(login => ({
        login,
        browserId: `ngx-session-${login.id}`,
        browser: login.userAgent ?? this.labels.unknownBrowser,
        detail: this.resolveDetail(login)
    })));

    constructor() {
        afterNextRender(() => void this.run(async () => await this.loadLogins()));
    }

    /**
     * Ends one login from the question that confirms it. Ending the one of this browser logs it out.
     * @param row - The login.
     */
    protected async logout(row: SessionRow): Promise<void> {
        const data: ConfirmDialogData = {
            title: this.labels.logoutTitle(row.browser),
            paragraphs: [row.login.current ? this.labels.logoutCurrentMessage : this.labels.logoutMessage],
            confirmButtonLabel: this.labels.logout,
            cancelButtonLabel: this.labels.cancel,
            confirmButtonColor: 'error'
        };
        this.status.set('');
        const ended: boolean = await this.dialogService.confirm(ConfirmDialogComponent, {
            ...data,
            run: async () => await this.authService.endLogin(row.login)
        });
        if (ended && !row.login.current) {
            await this.run(async () => {
                await this.loadLogins();
                this.status.set(this.labels.loggedOut);
            });
        }
    }

    /**
     * Ends every login from the question that confirms it, this one too.
     */
    protected async logoutEverywhere(): Promise<void> {
        const data: ConfirmDialogData = {
            title: this.labels.logoutEverywhereTitle,
            paragraphs: [this.labels.logoutEverywhereMessage],
            confirmButtonLabel: this.labels.logoutEverywhere,
            cancelButtonLabel: this.labels.cancel,
            confirmButtonColor: 'error'
        };
        await this.dialogService.confirm(ConfirmDialogComponent, { ...data, run: async () => await this.authService.logoutEverywhere() });
    }

    private resolveDetail(login: UserLogin): string {
        const parts: string[] = [
            ...login.current ? [this.labels.thisDevice] : [],
            ...login.lastUsedAt == undefined ? [] : [this.labels.lastUsedOn(this.dateFormat.format(new Date(login.lastUsedAt)))],
            ...login.ipAddress == undefined ? [] : [login.ipAddress]
        ];
        return parts.join(' · ');
    }

    private async loadLogins(): Promise<void> {
        this.logins.set(await this.authService.resolveLogins());
    }

    private async run(work: () => Promise<void>): Promise<void> {
        if (this.sending) {
            return;
        }
        this.sending = true;
        this.status.set('');
        try {
            await work();
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits it.
            this.errorHandler.handleError(error);
        }
        finally {
            this.sending = false;
        }
    }
}