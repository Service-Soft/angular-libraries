import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, ElementRef, inject, LOCALE_ID, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons/faTrashCan';
import { AuthService } from '@service-soft/ngx-auth/auth';
import { EntityActionService } from '@service-soft/ngx-entity/action';
import { EntityActionWithForm, formAction } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective, EntityServerChanges } from '@service-soft/ngx-entity/field-base';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { ListComponent, ListItemComponent } from '@service-soft/ui/list';
import { CreatedServiceAccountApiKeyModel, McpToolSummaryModel, ServiceAccountApiKeyModel } from 'zibri-contract';

import { NewServiceAccountApiKey } from './new-service-account-api-key.entity';
import { ServiceAccountApiKeyRow } from './service-account-api-key-row.model';
import { ServiceAccountMcpToolRow } from './service-account-mcp-tool-row.model';
import { ServiceAccountMcpToolsComponent } from './service-account-mcp-tools.component';
import { ServiceAccountSecretComponent } from './service-account-secret.component';
import { ServiceAccountSecret } from './service-account-secret.model';
import { ServiceAccount } from './service-account.entity';
import { ServiceAccountUtilities } from './service-account.utilities';
import { ServiceAccountsConfig } from './service-accounts-config.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';
import { ServiceAccountsService } from './service-accounts.service';

// tells the ids of several fields on one page apart
let nextId: number = 0;

/**
 * The field of the keys of a service account, `@Property.custom` of its `apiKeys`: each with its permissions, where it
 * acts and when it expires, never its secret, and the MCP tools the account can use when the app names their route.
 * Unless it is read-only, it adds a key in a form, whose secret shows once with a button that copies it, and revokes a
 * key after a question, both right away, as EntityServerChanges, so the dialog of the account closes with it loaded
 * again. Only used by the dialog of a service account.
 */
@Component({
    selector: 'ngx-service-account-api-keys-field',
    templateUrl: './service-account-api-keys-field.component.html',
    imports: [
        ButtonComponent,
        HeadingComponent,
        IconComponent,
        ListComponent,
        ListItemComponent,
        ServiceAccountMcpToolsComponent,
        ServiceAccountSecretComponent
    ],
    host: { class: 'grid gap-4' }
})
export class ServiceAccountApiKeysFieldComponent extends BaseEntityFieldDirective<ServiceAccount, ServiceAccountApiKeyModel[]> {
    private readonly config: ServiceAccountsConfig = inject(SERVICE_ACCOUNTS_CONFIG);

    /**
     * The texts.
     */
    protected readonly labels: ServiceAccountsLabels = this.config.labels;

    /**
     * The icon of the buttons that revoke.
     */
    protected readonly revokeIcon: IconDefinition = faTrashCan;

    /**
     * The level of the headings of the keys and the tools, below the heading of the dialog.
     */
    protected readonly headingLevel: HeadingLevel = 3;

    /**
     * What the ids of the field start with.
     */
    protected readonly idPrefix: string = `ngx-service-account-api-keys-${nextId++}`;

    /**
     * The id of the heading of the keys.
     */
    protected readonly headingId: string = `${this.idPrefix}-heading`;

    /**
     * Whether the field shows the MCP tools of the account.
     */
    protected readonly showsMcpTools: boolean = this.config.mcpToolsBaseUrl != undefined;

    /**
     * The key that was just added, or undefined.
     */
    protected readonly secret: WritableSignal<ServiceAccountSecret | undefined> = signal(undefined);

    /**
     * Why the key that was just added couldn't be copied, or none.
     */
    protected readonly copyError: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What the field last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly serviceAccountsService: ServiceAccountsService = inject(ServiceAccountsService);

    private readonly authService: AuthService = inject<AuthService>(AuthService);

    // the actions of the editor, so the form of a key is one of the dialogs of its part of the app
    private readonly actionService: EntityActionService = inject(EntityActionService);

    private readonly serverChanges: EntityServerChanges | null = inject(EntityServerChanges, { optional: true });

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly document: Document = inject(DOCUMENT);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly dateTimeFormat: Intl.DateTimeFormat = new Intl.DateTimeFormat(inject(LOCALE_ID), this.config.dateTimeFormat);

    private readonly addButton: Signal<ElementRef<HTMLButtonElement> | undefined> = viewChild('addButton', { read: ElementRef });

    /**
     * The keys as they show.
     */
    protected readonly rows: Signal<ServiceAccountApiKeyRow[]> = computed(() => (this.value() ?? []).map(apiKey => {
        const activeTenantId: string | undefined = this.authService.activeTenantId();
        return ServiceAccountUtilities.resolveApiKeyRow(apiKey, this.config.permissions, activeTenantId, this.labels, this.dateTimeFormat);
    }));

    // the tools its saved roles open, loaded as the dialog shows the account
    private readonly tools: ResourceRef<McpToolSummaryModel[] | undefined> = resource({
        params: () => this.showsMcpTools ? this.entity().id : undefined,
        loader: async ({ params }) => await this.serviceAccountsService.resolveMcpTools(params)
    });

    /**
     * The tools as they show, or undefined while they load.
     */
    protected readonly toolRows: Signal<ServiceAccountMcpToolRow[] | undefined> = computed(() => {
        const tools: McpToolSummaryModel[] | undefined = this.tools.hasValue() ? this.tools.value() : undefined;
        return tools?.map(tool => tool.kind === 'read'
            ? { tool, kind: this.labels.readTool, color: 'neutral' }
            : { tool, kind: this.labels.writeTool, color: 'secondary' });
    });

    /**
     * Whether the tools couldn't be loaded.
     */
    protected readonly toolsLoadingFailed: Signal<boolean> = computed(() => this.tools.error() != undefined);

    /**
     * Adds the key of a form to the account, and shows its secret once.
     */
    protected async addApiKey(): Promise<void> {
        const serviceAccountId: string = this.validateServiceAccountId();
        const activeTenantId: string | undefined = this.authService.activeTenantId();
        let created: CreatedServiceAccountApiKeyModel | undefined;
        const add: EntityActionWithForm<Partial<ServiceAccount>> = formAction({
            label: this.labels.addApiKey,
            form: {
                entity: () => NewServiceAccountApiKey,
                // conservative inside of a tenant: a key that acts only there
                values: () => activeTenantId == undefined ? {} : { bindToTenant: true }
            },
            run: async (_serviceAccount: Partial<ServiceAccount>, values: Partial<NewServiceAccountApiKey>) => {
                const apiKey: CreatedServiceAccountApiKeyModel = await this.serviceAccountsService.createApiKey(
                    serviceAccountId,
                    ServiceAccountUtilities.resolveNewApiKey(values, activeTenantId)
                );
                created = apiKey;
            }
        });
        if (!await this.actionService.run(add, this.entity()) || created == undefined) {
            return;
        }
        this.value.set([...this.value() ?? [], created.apiKey]);
        this.serverChanges?.markChanged();
        this.copyError.set(undefined);
        this.secret.set({ name: created.apiKey.name, key: created.key });
        this.announcement.set(this.labels.apiKeyCreated(created.apiKey.name));
        this.focusAfterRender(() => this.element.querySelector<HTMLElement>('[data-action="copy"]') ?? undefined);
    }

    /**
     * Copies the key that was just added, or says that the browser refused to.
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
     * Hides the key that was just added, which no request shows again.
     */
    protected dismissSecret(): void {
        this.secret.set(undefined);
        this.copyError.set(undefined);
        this.focusAfterRender(() => this.addButton()?.nativeElement);
    }

    /**
     * Revokes a key, once the user confirmed it.
     * @param apiKey - The key.
     */
    protected async revoke(apiKey: ServiceAccountApiKeyModel): Promise<void> {
        const serviceAccountId: string = this.validateServiceAccountId();
        const revoked: boolean = await this.dialogService.confirm(ConfirmDialogComponent, {
            title: this.labels.revokeQuestion(apiKey.name),
            paragraphs: [this.labels.revokeWarning],
            confirmButtonLabel: this.labels.revoke,
            cancelButtonLabel: this.labels.cancel,
            confirmButtonColor: 'error',
            run: async () => await this.serviceAccountsService.revokeApiKey(serviceAccountId, apiKey.id)
        });
        if (!revoked) {
            return;
        }
        this.value.set((this.value() ?? []).filter(candidate => candidate.id !== apiKey.id));
        this.serverChanges?.markChanged();
        this.announcement.set(this.labels.revoked(apiKey.name));
        // the button that was focused is gone with its key
        this.focusAfterRender(() => this.addButton()?.nativeElement);
    }

    // the field only shows for an account that is created, as its property is omitted for create.
    private validateServiceAccountId(): string {
        const id: string | undefined = this.entity().id;
        if (id == undefined) {
            throw new TypeError('The keys of a service account only show once it is created.');
        }
        return id;
    }

    private focusAfterRender(findElement: () => HTMLElement | undefined): void {
        afterNextRender({ write: () => findElement()?.focus() }, { injector: this.injector });
    }
}