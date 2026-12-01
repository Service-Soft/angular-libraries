import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { afterNextRender, booleanAttribute, Component, computed, ElementRef, inject, Injector, input, InputSignalWithTransform, LOCALE_ID, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { AuthErrorUtilities, AuthService } from '@service-soft/ngx-auth/auth';
import { BadgeColor, BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { InputChipsComponent } from '@service-soft/ui/input-chips';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { CreatedServiceAccountApiKeyModel, McpToolSummaryModel, ServiceAccountApiKeyModel, ServiceAccountModel, ZIBRI_SERVICE_ACCOUNT_LIMITS } from 'zibri-contract';

import { ServiceAccountsConfig } from './service-accounts-config.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';
import { ServiceAccountsService } from './service-accounts.service';

// the sections of a view are headed one level below it, and a heading of level 6 has no level below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

// tells the ids of several views on one page apart
let nextId: number = 0;

/**
 * The form creating a service account.
 */
type CreateForm = {
    /**
     * What the form does.
     */
    kind: 'create'
};

/**
 * A form changing the roles of a service account, or adding a key to it.
 */
type AccountForm = {
    /**
     * What the form does.
     */
    kind: 'roles' | 'apiKey',
    /**
     * The service account it changes.
     */
    serviceAccountId: string
};

/**
 * The form that shows.
 */
type ServiceAccountForm = CreateForm | AccountForm;

/**
 * A key that was just created, shown until the user is done with it.
 */
type ShownSecret = {
    /**
     * The service account it belongs to.
     */
    serviceAccountId: string,
    /**
     * The name of the key.
     */
    name: string,
    /**
     * The key itself.
     */
    key: string
};

/**
 * An API key as it shows in the list.
 */
type ApiKeyRow = {
    /**
     * The key.
     */
    apiKey: ServiceAccountApiKeyModel,
    /**
     * The id of its name, which describes its button.
     */
    nameId: string,
    /**
     * Its permissions, in words.
     */
    permissions: string,
    /**
     * Where it acts, in words.
     */
    actsIn: string,
    /**
     * When it expires, in words.
     */
    expiresAt: string,
    /**
     * When it was last used, in words.
     */
    lastUsedAt: string,
    /**
     * When it was created, in words.
     */
    createdAt: string
};

/**
 * A tool of the MCP server as it shows in the list.
 */
type McpToolRow = {
    /**
     * The tool.
     */
    tool: McpToolSummaryModel,
    /**
     * Whether the tool reads, in words.
     */
    kind: string,
    /**
     * The color of its badge, which tells a tool that proposes changes apart.
     */
    color: BadgeColor
};

/**
 * A service account as it shows in the list.
 */
type ServiceAccountRow = {
    /**
     * The service account.
     */
    serviceAccount: ServiceAccountModel,
    /**
     * The id of its heading, which describes its buttons.
     */
    headingId: string,
    /**
     * Its platform roles, in words.
     */
    roles: string,
    /**
     * Its roles in the tenant the user acts in, in words.
     */
    tenantRoles: string,
    /**
     * Its keys, oldest first.
     */
    apiKeys: ApiKeyRow[],
    /**
     * Whether the form changing its roles shows.
     */
    changingRoles: boolean,
    /**
     * Whether the form adding a key shows.
     */
    addingApiKey: boolean,
    /**
     * The key just created for it, or undefined.
     */
    secret: ShownSecret | undefined,
    /**
     * The tools its roles open, or undefined while they load or when the app shows none.
     */
    mcpTools: McpToolRow[] | undefined
};

/**
 * The service accounts of the api, like those of AI assistants, at the api of provideServiceAccountsConfig:
 * `<ngx-service-accounts canManage />`. Each shows its roles, its roles in the tenant the user acts in, its API keys
 * with their permissions, where they act and when they expire, never their secret, and the MCP tools it can use when
 * the app names their route. With `canManage`, like `service-accounts.manage`, the user creates service accounts,
 * changes their roles, adds a key, whose secret shows once with a button that copies it, revokes a key and deletes a
 * service account, both after a question. What the api refuses, like a role the user may not hand out, shows its
 * message.
 */
@Component({
    selector: 'ngx-service-accounts',
    templateUrl: './service-accounts.component.html',
    imports: [
        BadgeComponent,
        ButtonComponent,
        CalloutComponent,
        FormComponent,
        HeadingComponent,
        InputBooleanComponent,
        InputChipsComponent,
        InputDateComponent,
        InputStringComponent,
        LoadingDirective,
        NgTemplateOutlet
    ],
    host: { class: 'block' }
})
export class ServiceAccountsComponent {
    /**
     * The config of the service accounts.
     */
    protected readonly config: ServiceAccountsConfig = inject(SERVICE_ACCOUNTS_CONFIG);

    /**
     * Whether the user creates and changes service accounts and their keys, like with `service-accounts.manage`. The
     * default comes from provideServiceAccountsConfig.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManage, { transform: booleanAttribute });

    /**
     * The texts.
     */
    protected readonly labels: ServiceAccountsLabels = this.config.labels;

    /**
     * The longest values the api takes.
     */
    protected readonly limits: typeof ZIBRI_SERVICE_ACCOUNT_LIMITS = ZIBRI_SERVICE_ACCOUNT_LIMITS;

    /**
     * The level of the heading of the view.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of the service accounts and the form creating one.
     */
    protected readonly sectionLevel: HeadingLevel = SECTION_LEVELS[this.config.headingLevel];

    /**
     * The level of the headings of the keys and the tools of a service account.
     */
    protected readonly subsectionLevel: HeadingLevel = SECTION_LEVELS[this.sectionLevel];

    /**
     * Whether the view shows the MCP tools of each service account.
     */
    protected readonly showsMcpTools: boolean = this.config.mcpToolsBaseUrl != undefined;

    /**
     * The form that shows, or undefined for none.
     */
    protected readonly form: WritableSignal<ServiceAccountForm | undefined> = signal(undefined);

    /**
     * The name of the form creating a service account.
     */
    protected readonly name: WritableSignal<string> = signal('');

    /**
     * The platform roles of the form.
     */
    protected readonly roles: WritableSignal<string[]> = signal([]);

    /**
     * The roles in the tenant of the form.
     */
    protected readonly tenantRoles: WritableSignal<string[]> = signal([]);

    /**
     * The name of the form adding a key.
     */
    protected readonly apiKeyName: WritableSignal<string> = signal('');

    /**
     * The permissions of the form adding a key.
     */
    protected readonly permissions: WritableSignal<string[]> = signal([]);

    /**
     * The day the key of the form stops working at the end of, or undefined for one that works until it is revoked.
     */
    protected readonly expiresOn: WritableSignal<Date | undefined> = signal(undefined);

    /**
     * Whether the key of the form acts only in the tenant the user acts in.
     */
    protected readonly bindToTenant: WritableSignal<boolean> = signal(true);

    /**
     * Whether the key of the form is only exchanged for tokens bound to a DPoP key.
     */
    protected readonly requireDpop: WritableSignal<boolean> = signal(false);

    /**
     * The first day a key can expire at the end of.
     */
    protected readonly today: Date = new Date(new Date().setHours(0, 0, 0, 0));

    /**
     * Whether the form waits for the api.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused what the form sent, one paragraph each, or none.
     */
    protected readonly formError: WritableSignal<string[]> = signal([]);

    /**
     * Why the api refused deleting or revoking, one paragraph each, or none.
     */
    protected readonly error: WritableSignal<string[]> = signal([]);

    /**
     * Why the key that was just created couldn't be copied, or none.
     */
    protected readonly copyError: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly serviceAccountsService: ServiceAccountsService = inject(ServiceAccountsService);

    private readonly authService: AuthService = inject(AuthService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly document: Document = inject(DOCUMENT);

    private readonly injector: Injector = inject(Injector);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly dateTimeFormat: Intl.DateTimeFormat = new Intl.DateTimeFormat(inject(LOCALE_ID), this.config.dateTimeFormat);

    private readonly idPrefix: string = `ngx-service-accounts-${nextId++}`;

    private readonly createButton: Signal<ElementRef<HTMLButtonElement> | undefined> = viewChild('createButton', { read: ElementRef });

    /**
     * The key that was just created, or undefined.
     */
    private readonly secret: WritableSignal<ShownSecret | undefined> = signal(undefined);

    // the button that opened the form, which gets the focus back once it closes
    private opener: HTMLElement | undefined;

    // changes of this view update it in place rather than loading it again, so the list and the focus in it stay
    private readonly serviceAccounts: ResourceRef<ServiceAccountModel[] | undefined> = resource({
        loader: async () => await this.serviceAccountsService.resolveServiceAccounts()
    });

    // loaded again whenever a service account comes or goes or its roles change, which decide its tools, and not for a
    // key added or revoked
    private readonly mcpTools: ResourceRef<Map<string, McpToolSummaryModel[]> | undefined> = resource({
        params: () => {
            if (!this.showsMcpTools || !this.serviceAccounts.hasValue()) {
                return undefined;
            }
            return JSON.stringify((this.serviceAccounts.value() ?? [])
                .map(serviceAccount => [serviceAccount.id, serviceAccount.roles, serviceAccount.tenantRoles]));
        },
        loader: async () => {
            const serviceAccounts: ServiceAccountModel[] = this.serviceAccounts.hasValue() ? this.serviceAccounts.value() ?? [] : [];
            return new Map(await Promise.all(serviceAccounts.map(async serviceAccount => {
                const entry: [string, McpToolSummaryModel[]] = [serviceAccount.id, await this.serviceAccountsService.resolveMcpTools(serviceAccount.id)];
                return entry;
            })));
        }
    });

    /**
     * Whether the service accounts are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.serviceAccounts.isLoading());

    /**
     * Whether the service accounts couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.serviceAccounts.error() != undefined);

    /**
     * Whether the tools couldn't be loaded.
     */
    protected readonly mcpToolsLoadingFailed: Signal<boolean> = computed(() => this.mcpTools.error() != undefined);

    /**
     * Whether the user acts in a tenant, which roles in the tenant and keys bound to it need.
     */
    protected readonly actsInTenant: Signal<boolean> = computed(() => this.authService.activeTenantId() != undefined);

    /**
     * Whether the forms offer roles in the tenant.
     */
    protected readonly offersTenantRoles: Signal<boolean> = computed(() => this.actsInTenant() && this.config.tenantRoles.length > 0);

    /**
     * Whether the form creating a service account shows.
     */
    protected readonly creating: Signal<boolean> = computed(() => this.form()?.kind === 'create');

    /**
     * The service accounts as they show, by name.
     */
    protected readonly rows: Signal<ServiceAccountRow[]> = computed(() => {
        const serviceAccounts: ServiceAccountModel[] = this.serviceAccounts.hasValue() ? this.serviceAccounts.value() ?? [] : [];
        const form: ServiceAccountForm | undefined = this.form();
        const secret: ShownSecret | undefined = this.secret();
        const tools: Map<string, McpToolSummaryModel[]> | undefined = this.mcpTools.hasValue() ? this.mcpTools.value() : undefined;
        return serviceAccounts.map(serviceAccount => ({
            serviceAccount,
            headingId: `${this.idPrefix}-${serviceAccount.id}`,
            roles: this.describe(serviceAccount.roles, this.config.roles),
            tenantRoles: this.describe(serviceAccount.tenantRoles, this.config.tenantRoles),
            apiKeys: serviceAccount.apiKeys.map(apiKey => this.toApiKeyRow(apiKey)),
            changingRoles: form?.kind === 'roles' && form.serviceAccountId === serviceAccount.id,
            addingApiKey: form?.kind === 'apiKey' && form.serviceAccountId === serviceAccount.id,
            secret: secret?.serviceAccountId === serviceAccount.id ? secret : undefined,
            mcpTools: tools?.get(serviceAccount.id)?.map(tool => tool.kind === 'read'
                ? { tool, kind: this.labels.readTool, color: 'neutral' }
                : { tool, kind: this.labels.writeTool, color: 'secondary' })
        }));
    });

    /**
     * Whether the view says there are no service accounts: once they loaded.
     */
    protected readonly isEmpty: Signal<boolean> = computed(() => this.serviceAccounts.hasValue() && !this.rows().length);

    /**
     * Shows the empty form creating a service account, or hides it.
     * @param event - The click on the button that toggles it.
     */
    protected toggleCreate(event: Event): void {
        this.toggle({ kind: 'create' }, undefined, event);
    }

    /**
     * Shows the form changing the roles of a service account, filled with its roles, or hides it.
     * @param serviceAccount - The service account.
     * @param event - The click on the button that toggles it.
     */
    protected toggleRoles(serviceAccount: ServiceAccountModel, event: Event): void {
        this.toggle({ kind: 'roles', serviceAccountId: serviceAccount.id }, serviceAccount, event);
    }

    /**
     * Shows the empty form adding a key to a service account, or hides it.
     * @param serviceAccount - The service account.
     * @param event - The click on the button that toggles it.
     */
    protected toggleApiKey(serviceAccount: ServiceAccountModel, event: Event): void {
        this.toggle({ kind: 'apiKey', serviceAccountId: serviceAccount.id }, undefined, event);
    }

    /**
     * Hides the form without saving it, and gives the focus back to the button that opened it.
     */
    protected closeForm(): void {
        this.form.set(undefined);
        this.formError.set([]);
        const opener: HTMLElement | undefined = this.opener;
        this.focusAfterRender(() => opener);
    }

    /**
     * Creates the service account of the form.
     */
    protected async create(): Promise<void> {
        await this.send(async () => {
            const created: ServiceAccountModel = await this.serviceAccountsService.createServiceAccount({
                name: this.name().trim(),
                roles: this.roles(),
                tenantRoles: this.offersTenantRoles() ? this.tenantRoles() : []
            });
            this.serviceAccounts.update(serviceAccounts => this.sorted([...serviceAccounts ?? [], created]));
            return this.labels.created(created.name);
        });
    }

    /**
     * Saves the roles of the form as those of a service account. Roles of the tenant the view doesn't offer stay.
     * @param serviceAccount - The service account.
     */
    protected async saveRoles(serviceAccount: ServiceAccountModel): Promise<void> {
        await this.send(async () => {
            const saved: ServiceAccountModel = await this.serviceAccountsService.updateRoles(serviceAccount.id, {
                roles: this.roles(),
                tenantRoles: this.offersTenantRoles() ? this.tenantRoles() : serviceAccount.tenantRoles
            });
            this.replace(saved);
            return this.labels.rolesSaved(saved.name);
        });
    }

    /**
     * Creates the key of the form, and shows it once.
     * @param serviceAccount - The service account it is for.
     */
    protected async addApiKey(serviceAccount: ServiceAccountModel): Promise<void> {
        await this.send(async () => {
            const expiresOn: Date | undefined = this.expiresOn();
            const tenantId: string | undefined = this.bindToTenant() ? this.authService.activeTenantId() : undefined;
            const created: CreatedServiceAccountApiKeyModel = await this.serviceAccountsService.createApiKey(serviceAccount.id, {
                name: this.apiKeyName().trim(),
                permissions: this.permissions(),
                ...tenantId == undefined ? {} : { tenantId },
                // at the end of the day, which is when the next one begins
                ...expiresOn == undefined
                    ? {}
                    : { expiresAt: new Date(expiresOn.getFullYear(), expiresOn.getMonth(), expiresOn.getDate() + 1).toISOString() },
                requireDpop: this.requireDpop()
            });
            this.replace({ ...serviceAccount, apiKeys: [...serviceAccount.apiKeys, created.apiKey] });
            this.copyError.set(undefined);
            this.secret.set({ serviceAccountId: serviceAccount.id, name: created.apiKey.name, key: created.key });
            return this.labels.apiKeyCreated(created.apiKey.name);
        }, () => this.element.querySelector<HTMLElement>('[data-action="copy"]') ?? undefined);
    }

    /**
     * Copies the key that was just created, or says that the browser refused to.
     */
    protected async copy(): Promise<void> {
        const key: string | undefined = this.secret()?.key;
        this.copyError.set(undefined);
        this.announcement.set('');
        // undefined without a secure context, like on plain http, where the user copies the key themselves
        const clipboard: Clipboard | undefined = this.document.defaultView?.navigator.clipboard;
        const copied: boolean = key != undefined && clipboard != undefined && await clipboard.writeText(key).then(() => true, () => false);
        if (!copied) {
            this.copyError.set(this.labels.copyFailed);
            return;
        }
        this.announcement.set(this.labels.copied);
    }

    /**
     * Hides the key that was just created, which no request shows again.
     * @param row - The service account it belongs to.
     */
    protected dismissSecret(row: ServiceAccountRow): void {
        this.secret.set(undefined);
        this.copyError.set(undefined);
        this.focusAddApiKey(row.serviceAccount.id);
    }

    /**
     * Revokes a key, after asking.
     * @param serviceAccount - The service account it belongs to.
     * @param apiKey - The key.
     */
    protected async revoke(serviceAccount: ServiceAccountModel, apiKey: ServiceAccountApiKeyModel): Promise<void> {
        const confirmed: boolean = await this.confirm(this.labels.revokeQuestion(apiKey.name), this.labels.revokeWarning, this.labels.revoke);
        if (!confirmed || !await this.run(async () => await this.serviceAccountsService.revokeApiKey(serviceAccount.id, apiKey.id))) {
            return;
        }
        this.replace({ ...serviceAccount, apiKeys: serviceAccount.apiKeys.filter(candidate => candidate.id !== apiKey.id) });
        this.announcement.set(this.labels.revoked(apiKey.name));
        // the button that was focused is gone with its key
        this.focusAddApiKey(serviceAccount.id);
    }

    /**
     * Deletes a service account, after asking. The api revokes its keys with it.
     * @param serviceAccount - The service account.
     */
    protected async delete(serviceAccount: ServiceAccountModel): Promise<void> {
        const confirmed: boolean = await this.confirm(
            this.labels.deleteQuestion(serviceAccount.name),
            this.labels.deleteWarning,
            this.labels.delete
        );
        if (!confirmed || !await this.run(async () => await this.serviceAccountsService.deleteServiceAccount(serviceAccount.id))) {
            return;
        }
        this.serviceAccounts.update(serviceAccounts => serviceAccounts?.filter(candidate => candidate.id !== serviceAccount.id));
        const form: ServiceAccountForm | undefined = this.form();
        if (form != undefined && form.kind !== 'create' && form.serviceAccountId === serviceAccount.id) {
            this.form.set(undefined);
        }
        if (this.secret()?.serviceAccountId === serviceAccount.id) {
            this.secret.set(undefined);
        }
        this.announcement.set(this.labels.deleted(serviceAccount.name));
        // the button that was focused is gone with its row
        this.focusAfterRender(() => this.createButton()?.nativeElement);
    }

    private toggle(form: ServiceAccountForm, serviceAccount: ServiceAccountModel | undefined, event: Event): void {
        if (this.isOpen(form)) {
            this.closeForm();
            return;
        }
        // Safari doesn't focus a button that is clicked, so it is the target of the click rather than the active element
        this.opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined;
        this.name.set('');
        this.roles.set(serviceAccount?.roles ?? []);
        this.tenantRoles.set(serviceAccount?.tenantRoles ?? []);
        this.apiKeyName.set('');
        this.permissions.set([]);
        this.expiresOn.set(undefined);
        // conservative by default: a key that acts in one tenant, sent in the header as an MCP client does
        this.bindToTenant.set(this.actsInTenant());
        this.requireDpop.set(false);
        this.formError.set([]);
        this.error.set([]);
        this.form.set(form);
        // only one form shows at a time
        this.focusAfterRender(() => this.element.querySelector<HTMLInputElement>('form input') ?? undefined);
    }

    // a change the form sends: what the api refuses shows in the form, which stays; what it does is announced, and the
    // form closes
    private async send(change: () => Promise<string>, findFocus?: () => HTMLElement | undefined): Promise<void> {
        if (this.saving()) {
            return;
        }
        this.saving.set(true);
        this.formError.set([]);
        this.announcement.set('');
        try {
            const announcement: string = await change();
            this.closeForm();
            this.announcement.set(announcement);
            if (findFocus != undefined) {
                this.focusAfterRender(findFocus);
            }
        }
        catch (error) {
            this.formError.set(AuthErrorUtilities.findErrorParagraphs(error) ?? [this.labels.failed]);
        }
        finally {
            this.saving.set(false);
        }
    }

    // a change of a button outside of the forms, whose refusal shows above the list
    private async run(change: () => Promise<void>): Promise<boolean> {
        this.error.set([]);
        this.announcement.set('');
        try {
            await change();
            return true;
        }
        catch (error) {
            this.error.set(AuthErrorUtilities.findErrorParagraphs(error) ?? [this.labels.failed]);
            return false;
        }
    }

    private async confirm(title: string, warning: string, confirmLabel: string): Promise<boolean> {
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, {
            title,
            paragraphs: [warning],
            confirmButtonLabel: confirmLabel,
            cancelButtonLabel: this.labels.cancel,
            confirmButtonColor: 'error'
        }).closed;
        return confirmed === true;
    }

    private isOpen(form: ServiceAccountForm): boolean {
        const current: ServiceAccountForm | undefined = this.form();
        if (current == undefined || current.kind !== form.kind) {
            return false;
        }
        return current.kind === 'create' || form.kind === 'create' || current.serviceAccountId === form.serviceAccountId;
    }

    private replace(serviceAccount: ServiceAccountModel): void {
        this.serviceAccounts.update(serviceAccounts => (serviceAccounts ?? [])
            .map(candidate => candidate.id === serviceAccount.id ? serviceAccount : candidate));
    }

    private sorted(serviceAccounts: ServiceAccountModel[]): ServiceAccountModel[] {
        return serviceAccounts.sort((a, b) => a.name.localeCompare(b.name));
    }

    private toApiKeyRow(apiKey: ServiceAccountApiKeyModel): ApiKeyRow {
        return {
            apiKey,
            nameId: `${this.idPrefix}-key-${apiKey.id}`,
            permissions: this.describe(apiKey.permissions, this.config.permissions),
            actsIn: this.resolveActsIn(apiKey),
            expiresAt: apiKey.expiresAt == undefined ? this.labels.neverExpires : this.dateTimeFormat.format(new Date(apiKey.expiresAt)),
            lastUsedAt: apiKey.lastUsedAt == undefined ? this.labels.neverUsed : this.dateTimeFormat.format(new Date(apiKey.lastUsedAt)),
            createdAt: this.dateTimeFormat.format(new Date(apiKey.createdAt))
        };
    }

    private resolveActsIn(apiKey: ServiceAccountApiKeyModel): string {
        if (apiKey.tenantId == undefined) {
            return this.labels.everyTenant;
        }
        return apiKey.tenantId === this.authService.activeTenantId() ? this.labels.thisTenant : this.labels.otherTenant;
    }

    // the labels the app gave the values, and a value it gave none as it is
    private describe(values: string[], options: InputOption<string>[]): string {
        if (!values.length) {
            return this.labels.none;
        }
        return values.map(value => options.find(option => option.value === value)?.label ?? value).join(', ');
    }

    private focusAddApiKey(serviceAccountId: string): void {
        this.focusAfterRender(() => this.element.querySelector<HTMLElement>(`[data-add-api-key="${serviceAccountId}"]`) ?? undefined);
    }

    private focusAfterRender(findElement: () => HTMLElement | undefined): void {
        afterNextRender({ write: () => findElement()?.focus() }, { injector: this.injector });
    }
}
