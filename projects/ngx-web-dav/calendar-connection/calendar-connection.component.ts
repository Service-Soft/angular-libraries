import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, computed, ElementRef, ErrorHandler, inject, Injector, LOCALE_ID, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { EntityDialogService } from '@service-soft/ngx-entity/dialog';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { CalendarConnectionLabels, CalendarConnectionPauseProblem, CalendarConnectionService, WEB_DAV_CONFIG, WebDavConfig, WebDavConnectionsLabels } from '@service-soft/ngx-web-dav/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { EmptyStateActionsComponent, EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent } from '@service-soft/ui/heading';
import { LoadingDirective } from '@service-soft/ui/loading';
import { UserCalendarConnectionModel } from 'zibri-contract';

import { CalendarConnectionFormService } from './calendar-connection-form.service';
import { CalendarConnection } from './calendar-connection.entity';

/**
 * Why a connection was paused, as the view shows it.
 */
type CalendarConnectionPause = {
    /**
     * Since when nothing is written into the calendar.
     */
    heading: string,
    /**
     * What stopped working.
     */
    problem: string
};

/**
 * The buttons the focus moves to once the view changed.
 */
type CalendarConnectionAction = 'connect' | 'test';

/**
 * The codes of the problems a pause names in words.
 */
const PAUSE_PROBLEMS: CalendarConnectionPauseProblem[] = ['credentials', 'forbidden', 'folder', 'unreachable', 'unknownHost'];

/**
 * The connection of the current user to a calendar of their own, like the personal calendar of their Nextcloud, which
 * the app writes into for them, at the api of the calendarConnectionUrl of provideWebDavConfig:
 * `<ngx-web-dav-calendar-connection />`. Without one, a button connects a calendar in a dialog, which the api adds once
 * it reached the calendar. With one, it shows its server, url, username and calendar, never the password, and since
 * when and why it is paused, with buttons that test it again, change it in a dialog and remove it after a question.
 * Testing or saving a paused connection resumes it. What the test finds shows in the view, what the api refuses about a
 * value of the dialog at its field, and any other error goes to the ErrorHandler.
 */
@Component({
    selector: 'ngx-web-dav-calendar-connection',
    templateUrl: './calendar-connection.component.html',
    imports: [ButtonComponent, CalloutComponent, EmptyStateActionsComponent, EmptyStateComponent, HeadingComponent, LoadingDirective],
    // here rather than in the root, so it saves with the CalendarConnectionService of the config of where it is used.
    providers: [CalendarConnectionFormService],
    host: { class: 'block' }
})
export class CalendarConnectionComponent {
    /**
     * The config of the WebDAV connections.
     */
    protected readonly config: WebDavConfig = inject(WEB_DAV_CONFIG);

    /**
     * The texts of the calendar connection.
     */
    protected readonly labels: CalendarConnectionLabels = this.config.labels.calendarConnection;

    /**
     * The texts of the connections, which name the server, url, username and password.
     */
    protected readonly connectionLabels: WebDavConnectionsLabels = this.config.labels.connections;

    private readonly connectionService: CalendarConnectionService = inject(CalendarConnectionService);

    private readonly formService: CalendarConnectionFormService = inject(CalendarConnectionFormService);

    private readonly entityDialogService: EntityDialogService = inject(EntityDialogService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly injector: Injector = inject(Injector);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The connection of the user, null while they have none.
     */
    protected readonly connection: ResourceRef<UserCalendarConnectionModel | null | undefined> = resource({
        loader: async () => await this.connectionService.resolveConnection()
    });

    /**
     * The connection that shows, or undefined while there is none or it loads.
     */
    protected readonly shown: Signal<UserCalendarConnectionModel | undefined> = computed(() => {
        return this.connection.hasValue() ? this.connection.value() ?? undefined : undefined;
    });

    /**
     * Whether the user has no connection, which a button then connects.
     */
    protected readonly showsNoConnection: Signal<boolean> = computed(() => {
        return this.connection.hasValue() && this.connection.value() == undefined;
    });

    /**
     * Whether the connection couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.connection.error() != undefined);

    /**
     * Since when and why the connection is paused, or undefined while it works.
     */
    protected readonly pause: Signal<CalendarConnectionPause | undefined> = computed(() => {
        const connection: UserCalendarConnectionModel | undefined = this.shown();
        if (connection?.pausedAt == undefined) {
            return undefined;
        }
        const since: string = new Intl.DateTimeFormat(this.locale, this.config.dateTimeFormat).format(new Date(connection.pausedAt));
        const problem: CalendarConnectionPauseProblem | undefined = PAUSE_PROBLEMS.find(code => code === connection.pauseProblem);
        return {
            heading: this.labels.paused(since),
            problem: problem == undefined ? this.labels.otherPauseProblem : this.labels.pauseProblems[problem]
        };
    });

    /**
     * What the last test found, empty while it passed or nothing was tested.
     */
    protected readonly testProblems: WritableSignal<string[]> = signal([]);

    /**
     * Whether the view waits for the test of the api.
     */
    protected readonly testing: WritableSignal<boolean> = signal(false);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * Connects a calendar in the dialog, which the api adds once it reached the calendar.
     */
    protected async connect(): Promise<void> {
        this.clearMessages();
        const created: CalendarConnection | undefined = await this.entityDialogService.create(this.formService, {
            title: this.labels.connect,
            savingLabel: this.labels.testing
        });
        if (created != undefined) {
            await this.reload(this.labels.saved);
        }
    }

    /**
     * Changes the connection in the dialog, which resumes it when it was paused.
     */
    protected async change(): Promise<void> {
        const connection: UserCalendarConnectionModel | undefined = this.shown();
        if (connection == undefined) {
            return;
        }
        this.clearMessages();
        const saved: CalendarConnection | undefined = await this.entityDialogService.edit(
            this.formService,
            EntityUtilities.resolveFromJson(CalendarConnection, connection),
            { title: this.labels.changeTitle, savingLabel: this.labels.testing }
        );
        if (saved != undefined) {
            await this.reload(this.labels.saved);
        }
    }

    /**
     * Tests the connection again, which resumes it when it was paused, and shows what the test found when it failed.
     */
    protected async test(): Promise<void> {
        if (this.testing()) {
            return;
        }
        this.clearMessages();
        this.testing.set(true);
        try {
            this.connection.set(await this.connectionService.testConnection());
            this.announcement.set(this.labels.tested);
        }
        catch (error) {
            const problems: string[] | undefined = CalendarConnectionComponent.findProblems(error);
            if (problems == undefined) {
                // handed on rather than thrown: nothing awaits the click.
                this.errorHandler.handleError(error);
            }
            else {
                this.testProblems.set(problems);
            }
        }
        finally {
            this.testing.set(false);
        }
    }

    /**
     * Removes the connection from the question that confirms it, which stays open while the api refuses.
     */
    protected async remove(): Promise<void> {
        this.clearMessages();
        const removed: boolean = await this.dialogService.confirm(ConfirmDialogComponent, {
            title: this.labels.removeQuestion,
            paragraphs: [this.labels.removeWarning],
            confirmButtonLabel: this.labels.remove,
            cancelButtonLabel: this.labels.cancel,
            confirmButtonColor: 'error',
            run: async () => await this.connectionService.deleteConnection()
        });
        if (removed) {
            // eslint-disable-next-line unicorn/no-null -- the api answers no connection as null
            this.connection.set(null);
            this.announcement.set(this.labels.removed);
            this.focusAfterRender('connect');
        }
    }

    // the connection as the api has it after a dialog saved it, which answers it without when it was paused
    private async reload(announcement: string): Promise<void> {
        try {
            this.connection.set(await this.connectionService.resolveConnection());
            this.announcement.set(announcement);
            this.focusAfterRender('test');
        }
        catch (error) {
            this.errorHandler.handleError(error);
        }
    }

    private clearMessages(): void {
        this.testProblems.set([]);
        this.announcement.set('');
    }

    // the button that was focused is gone once the connection was added or removed
    private focusAfterRender(button: CalendarConnectionAction): void {
        afterNextRender(
            { write: () => this.element.querySelector<HTMLButtonElement>(`button[data-action="${button}"]`)?.focus() },
            { injector: this.injector }
        );
    }

    // the messages of a test the api refused with a problem at a field, or undefined for any other error
    private static findProblems(error: unknown): string[] | undefined {
        if (!(error instanceof HttpErrorResponse) || error.status !== 400) {
            return undefined;
        }
        const body: unknown = error.error;
        const problems: unknown = typeof body === 'object' && body != undefined ? Reflect.get(body, 'problems') : undefined;
        if (!Array.isArray(problems) || problems.length === 0) {
            return undefined;
        }
        return problems.map(problem => {
            const message: unknown = typeof problem === 'object' && problem != undefined ? Reflect.get(problem, 'message') : undefined;
            return typeof message === 'string' ? message : String(message);
        });
    }
}