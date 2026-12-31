import { booleanAttribute, Component, computed, inject, input, InputSignalWithTransform, Signal } from '@angular/core';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';

import { ServiceAccountEntityService } from './service-account-entity.service';
import { ServiceAccount } from './service-account.entity';
import { ServiceAccountUtilities } from './service-account.utilities';
import { ServiceAccountsConfig } from './service-accounts-config.model';
import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The service accounts of the api, like those of AI assistants, at the api of provideServiceAccountsConfig:
 * `<ngx-service-accounts canManage />`. A table shows each with its roles, its roles in the tenant the user acts in and
 * how many API keys it has. Its dialog shows the keys with their permissions, where they act and when they expire, never
 * their secret, and the MCP tools it can use when the app names their route. With `canManage`, like
 * `service-accounts.manage`, the user creates service accounts, changes their roles, adds a key, whose secret shows once
 * with a button that copies it, revokes a key and deletes a service account, both after a question. What the api
 * refuses, like a role the user may not hand out, goes to the ErrorHandler.
 */
@Component({
    selector: 'ngx-service-accounts',
    templateUrl: './service-accounts.component.html',
    imports: [EmptyStateComponent, EntityTableComponent],
    host: { class: 'block' }
})
export class ServiceAccountsComponent {
    private readonly config: ServiceAccountsConfig = inject(SERVICE_ACCOUNTS_CONFIG);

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
     * The level of the heading of the view, the label of its table.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * Reads and changes the service accounts.
     */
    protected readonly service: ServiceAccountEntityService = inject(ServiceAccountEntityService);

    /**
     * The columns: the name, the roles the view offers, and how many keys an account has.
     */
    protected readonly columns: Signal<EntityTableColumnInput<ServiceAccount>[]> = computed(() => {
        const roles: EntityTableColumnInput<ServiceAccount>[] = this.config.roles.length
            ? [this.resolveRolesColumn('roles', this.config.roles)]
            : [];
        const tenantRoles: EntityTableColumnInput<ServiceAccount>[] = this.service.offersTenantRoles()
            ? [this.resolveRolesColumn('tenantRoles', this.config.tenantRoles)]
            : [];
        return [
            'name',
            ...roles,
            ...tenantRoles,
            { key: 'apiKeys', value: serviceAccount => String(serviceAccount.apiKeys.length), align: 'end' }
        ];
    });

    /**
     * What a new account starts with: the roles the view offers, each field showing as it isn't undefined, with the
     * role an app offers alone chosen, such as the one of its AI assistant.
     */
    protected readonly createValues: Signal<Partial<ServiceAccount>> = computed(() => ({
        roles: this.config.roles.length ? this.resolveLoneOption(this.config.roles) : undefined,
        tenantRoles: this.service.offersTenantRoles() ? this.resolveLoneOption(this.config.tenantRoles) : undefined
    }));

    /**
     * The heading of the dialog of an account: its name.
     * @param serviceAccount - The account.
     * @returns The name.
     */
    protected readonly resolveEditTitle: (serviceAccount: ServiceAccount) => string = serviceAccount => serviceAccount.name;

    /**
     * The question before an account is deleted.
     * @param serviceAccount - The account.
     * @returns The question, with its name.
     */
    protected readonly resolveDeleteTitle: (serviceAccount: ServiceAccount) => string
        = serviceAccount => this.labels.deleteQuestion(serviceAccount.name);

    // the options of the roles load in the form, so a cell names them by their labels itself.
    private resolveRolesColumn(key: 'roles' | 'tenantRoles', options: InputOption<string>[]): EntityTableColumnInput<ServiceAccount> {
        return {
            key,
            value: serviceAccount => ServiceAccountUtilities.resolveValuesText(serviceAccount[key] ?? [], options, this.labels.none)
        };
    }

    private resolveLoneOption(options: InputOption<string>[]): string[] {
        return options.length === 1 ? options.map(option => option.value) : [];
    }
}