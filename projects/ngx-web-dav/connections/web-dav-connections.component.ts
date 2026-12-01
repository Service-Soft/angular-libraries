import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, booleanAttribute, Component, computed, ElementRef, inject, Injector, input, InputSignalWithTransform, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { WEB_DAV_CONFIG, WebDavConfig, WebDavConnectionsLabels, WebDavConnectionsService } from '@service-soft/ngx-web-dav/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ErrorResponseBody, TenantWebDavConnectionChangeModel, TenantWebDavConnectionModel, WebDavConnectionKind, ZIBRI_WEB_DAV_CONNECTION_LIMITS } from 'zibri-contract';

// the sections of a view are headed one level below it, and a heading of level 6 has no level below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

// tells the ids of several views on one page apart
let nextId: number = 0;

/**
 * The form adding a connection.
 */
type AddForm = {
    /**
     * What the form does.
     */
    kind: 'add'
};

/**
 * A form changing a connection or its password.
 */
type ChangeForm = {
    /**
     * What the form does.
     */
    kind: 'edit' | 'password',
    /**
     * The connection it changes.
     */
    connectionId: string
};

/**
 * The form that shows.
 */
type ConnectionForm = AddForm | ChangeForm;

/**
 * A connection as it shows in the list.
 */
type ConnectionRow = {
    /**
     * The connection.
     */
    connection: TenantWebDavConnectionModel,
    /**
     * What server it reaches, in words.
     */
    kind: string,
    /**
     * The id of its heading, which describes its buttons.
     */
    headingId: string,
    /**
     * Whether the form changing it shows.
     */
    editing: boolean,
    /**
     * Whether the form changing its password shows.
     */
    changingPassword: boolean
};

/**
 * The connections of the tenant to folders of WebDAV servers, like its Nextcloud, at the api of provideWebDavConfig:
 * `<ngx-web-dav-connections canManage />`. Each shows its name, the server it reaches, the url of its folder and the
 * username it logs in with, never its password. With `canManage`, like `web-dav-connections.manage`, the user adds
 * connections, which the api adds once it reached the folder with them, changes their name, server, url and username,
 * sets a new password, and deletes them after a question. What the api refuses, like a password the server refused or
 * a connection that is still used, shows its message.
 */
@Component({
    selector: 'ngx-web-dav-connections',
    templateUrl: './web-dav-connections.component.html',
    imports: [ButtonComponent, CalloutComponent, FormComponent, HeadingComponent, InputSelectComponent, InputStringComponent, LoadingDirective, NgTemplateOutlet],
    host: { class: 'block' }
})
export class WebDavConnectionsComponent {
    /**
     * The config of the WebDAV connections.
     */
    protected readonly config: WebDavConfig = inject(WEB_DAV_CONFIG);

    /**
     * Whether the user adds, changes and deletes connections, like with `web-dav-connections.manage`. The default comes
     * from provideWebDavConfig.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManage, { transform: booleanAttribute });

    /**
     * The texts of the connections.
     */
    protected readonly labels: WebDavConnectionsLabels = this.config.labels.connections;

    /**
     * The longest values the api takes.
     */
    protected readonly limits: typeof ZIBRI_WEB_DAV_CONNECTION_LIMITS = ZIBRI_WEB_DAV_CONNECTION_LIMITS;

    /**
     * The level of the heading of the view.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of the connections and the form adding one.
     */
    protected readonly sectionLevel: HeadingLevel = SECTION_LEVELS[this.config.headingLevel];

    /**
     * The form that shows, or undefined for none.
     */
    protected readonly form: WritableSignal<ConnectionForm | undefined> = signal(undefined);

    /**
     * The name of the form.
     */
    protected readonly name: WritableSignal<string> = signal('');

    /**
     * The server of the form, undefined until the user chose one: which is right isn't for the view to guess.
     */
    protected readonly kind: WritableSignal<WebDavConnectionKind | undefined> = signal(undefined);

    /**
     * The servers to choose from.
     */
    protected readonly kindOptions: InputOption<WebDavConnectionKind>[] = Object.values(WebDavConnectionKind)
        .map(kind => ({ label: this.labels.kinds[kind], value: kind }));

    /**
     * The hint of the url, which says where the url of a Nextcloud is.
     */
    protected readonly urlHint: Signal<string> = computed(() => {
        return this.kind() === WebDavConnectionKind.NEXTCLOUD ? this.labels.nextcloudUrlHint : this.labels.urlHint;
    });

    /**
     * The url of the form.
     */
    protected readonly url: WritableSignal<string> = signal('');

    /**
     * The username of the form.
     */
    protected readonly username: WritableSignal<string> = signal('');

    /**
     * The password of the form, never filled in by the view.
     */
    protected readonly password: WritableSignal<string> = signal('');

    /**
     * Whether the form waits for the api, which tests the connection first.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused what the form sent, one paragraph each, or none.
     */
    protected readonly formError: WritableSignal<string[]> = signal([]);

    /**
     * Why the api refused deleting a connection, one paragraph each, or none.
     */
    protected readonly error: WritableSignal<string[]> = signal([]);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly connectionsService: WebDavConnectionsService = inject(WebDavConnectionsService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly idPrefix: string = `ngx-web-dav-connections-${nextId++}`;

    private readonly addButton: Signal<ElementRef<HTMLButtonElement> | undefined> = viewChild('addButton', { read: ElementRef });

    // the button that opened the form, which gets the focus back once it closes
    private opener: HTMLElement | undefined;

    // changes of this view update it in place rather than loading it again, so the list and the focus in it stay
    private readonly connections: ResourceRef<TenantWebDavConnectionModel[] | undefined> = resource({
        loader: async () => await this.connectionsService.resolveConnections()
    });

    /**
     * Whether the connections are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.connections.isLoading());

    /**
     * Whether the connections couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.connections.error() != undefined);

    /**
     * Whether the form adding a connection shows.
     */
    protected readonly adding: Signal<boolean> = computed(() => this.form()?.kind === 'add');

    /**
     * The connections as they show, by name.
     */
    protected readonly rows: Signal<ConnectionRow[]> = computed(() => {
        const connections: TenantWebDavConnectionModel[] = this.connections.hasValue() ? this.connections.value() ?? [] : [];
        const form: ConnectionForm | undefined = this.form();
        return connections.map(connection => ({
            connection,
            kind: this.labels.kinds[connection.kind],
            headingId: `${this.idPrefix}-${connection.id}`,
            editing: form?.kind === 'edit' && form.connectionId === connection.id,
            changingPassword: form?.kind === 'password' && form.connectionId === connection.id
        }));
    });

    /**
     * Whether the view says there are no connections: once they loaded.
     */
    protected readonly isEmpty: Signal<boolean> = computed(() => this.connections.hasValue() && !this.rows().length);

    /**
     * Shows the empty form adding a connection, or hides it.
     * @param event - The click on the button that toggles it.
     */
    protected toggleAdd(event: Event): void {
        this.toggle({ kind: 'add' }, undefined, event);
    }

    /**
     * Shows the form changing a connection, filled with its values, or hides it.
     * @param connection - The connection.
     * @param event - The click on the button that toggles it.
     */
    protected toggleEdit(connection: TenantWebDavConnectionModel, event: Event): void {
        this.toggle({ kind: 'edit', connectionId: connection.id }, connection, event);
    }

    /**
     * Shows the empty form setting a new password of a connection, or hides it.
     * @param connection - The connection.
     * @param event - The click on the button that toggles it.
     */
    protected togglePassword(connection: TenantWebDavConnectionModel, event: Event): void {
        this.toggle({ kind: 'password', connectionId: connection.id }, undefined, event);
    }

    /**
     * Hides the form without saving it, and gives the focus back to the button that opened it.
     */
    protected closeForm(): void {
        this.form.set(undefined);
        this.formError.set([]);
        this.password.set('');
        const opener: HTMLElement | undefined = this.opener;
        this.focusAfterRender(() => opener);
    }

    /**
     * Adds the connection of the form, which the api tests first.
     */
    protected async add(): Promise<void> {
        const kind: WebDavConnectionKind | undefined = this.kind();
        // the select is required, so the form submits only once one is chosen
        if (kind == undefined) {
            return;
        }
        await this.send(async () => {
            const created: TenantWebDavConnectionModel = await this.connectionsService.createConnection({
                name: this.name().trim(),
                kind,
                url: this.url().trim(),
                username: this.username().trim(),
                password: this.password()
            });
            this.connections.update(connections => this.sorted([...connections ?? [], created]));
            return this.labels.added(created.name);
        });
    }

    /**
     * Saves the values of the form that differ from the connection. A changed server, url or username is tested by the
     * api.
     * @param connection - The connection the form changes.
     */
    protected async save(connection: TenantWebDavConnectionModel): Promise<void> {
        const name: string = this.name().trim();
        const kind: WebDavConnectionKind = this.kind() ?? connection.kind;
        const url: string = this.url().trim();
        const username: string = this.username().trim();
        const change: TenantWebDavConnectionChangeModel = {
            ...name === connection.name ? {} : { name },
            ...kind === connection.kind ? {} : { kind },
            ...url === connection.url ? {} : { url },
            ...username === connection.username ? {} : { username }
        };
        if (!Object.keys(change).length) {
            this.closeForm();
            return;
        }
        await this.send(async () => await this.replace(connection.id, change, this.labels.saved));
    }

    /**
     * Sets the password of the form as the new one of a connection, which the api tests first.
     * @param connection - The connection.
     */
    protected async savePassword(connection: TenantWebDavConnectionModel): Promise<void> {
        await this.send(async () => await this.replace(connection.id, { password: this.password() }, this.labels.passwordChanged));
    }

    /**
     * Deletes a connection, after asking. The api refuses it while the connection is used, and names where.
     * @param connection - The connection.
     */
    protected async delete(connection: TenantWebDavConnectionModel): Promise<void> {
        this.error.set([]);
        this.announcement.set('');
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, {
            title: this.labels.deleteQuestion(connection.name),
            paragraphs: [this.labels.deleteWarning],
            confirmButtonLabel: this.labels.delete,
            cancelButtonLabel: this.labels.cancel,
            confirmButtonColor: 'error'
        }).closed;
        if (confirmed !== true) {
            return;
        }
        try {
            await this.connectionsService.deleteConnection(connection.id);
        }
        catch (error) {
            this.error.set(this.resolveErrorParagraphs(error));
            return;
        }
        this.connections.update(connections => connections?.filter(candidate => candidate.id !== connection.id));
        const form: ConnectionForm | undefined = this.form();
        if (form != undefined && form.kind !== 'add' && form.connectionId === connection.id) {
            this.form.set(undefined);
        }
        this.announcement.set(this.labels.deleted(connection.name));
        // the button that was focused is gone with its row
        this.focusAfterRender(() => this.addButton()?.nativeElement);
    }

    private toggle(form: ConnectionForm, connection: TenantWebDavConnectionModel | undefined, event: Event): void {
        if (this.isOpen(form)) {
            this.closeForm();
            return;
        }
        // Safari doesn't focus a button that is clicked, so it is the target of the click rather than the active element
        this.opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined;
        this.name.set(connection?.name ?? '');
        this.kind.set(connection?.kind);
        this.url.set(connection?.url ?? '');
        this.username.set(connection?.username ?? '');
        this.password.set('');
        this.formError.set([]);
        this.error.set([]);
        this.form.set(form);
        // only one form shows at a time
        this.focusAfterRender(() => this.element.querySelector<HTMLInputElement>('form input') ?? undefined);
    }

    // a change the form sends: what the api refuses shows in the form, which stays; what it does is announced, and the
    // form closes
    private async send(change: () => Promise<string>): Promise<void> {
        if (this.saving()) {
            return;
        }
        this.saving.set(true);
        this.formError.set([]);
        this.announcement.set(this.labels.testing);
        try {
            const announcement: string = await change();
            this.closeForm();
            this.announcement.set(announcement);
        }
        catch (error) {
            this.announcement.set('');
            this.formError.set(this.resolveErrorParagraphs(error));
        }
        finally {
            this.saving.set(false);
        }
    }

    private isOpen(form: ConnectionForm): boolean {
        const current: ConnectionForm | undefined = this.form();
        return current?.kind === form.kind && (current.kind === 'add' || form.kind === 'add' || current.connectionId === form.connectionId);
    }

    private async replace(
        connectionId: string,
        change: TenantWebDavConnectionChangeModel,
        announce: (name: string) => string
    ): Promise<string> {
        const saved: TenantWebDavConnectionModel = await this.connectionsService.updateConnection(connectionId, change);
        this.connections.update(connections => {
            return this.sorted((connections ?? []).map(candidate => candidate.id === saved.id ? saved : candidate));
        });
        return announce(saved.name);
    }

    private sorted(connections: TenantWebDavConnectionModel[]): TenantWebDavConnectionModel[] {
        return connections.sort((a, b) => a.name.localeCompare(b.name));
    }

    private focusAfterRender(findElement: () => HTMLElement | undefined): void {
        afterNextRender({ write: () => findElement()?.focus() }, { injector: this.injector });
    }

    // the paragraphs of the message of the api, all of them, like each use of a connection that is still used
    private resolveErrorParagraphs(error: unknown): string[] {
        if (!(error instanceof HttpErrorResponse)) {
            throw error;
        }
        const body: ErrorResponseBody | undefined = ErrorResponseUtilities.findErrorResponseBody(error);
        if (body == undefined) {
            return [this.labels.requestFailed];
        }
        return body.paragraphs.length ? body.paragraphs : [body.message];
    }
}
