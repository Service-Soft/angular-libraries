import { InputOption } from '@service-soft/ui/input';
import { NewServiceAccountApiKeyModel, ServiceAccountApiKeyModel } from 'zibri-contract';

import { NewServiceAccountApiKey } from './new-service-account-api-key.entity';
import { ServiceAccountApiKeyRow } from './service-account-api-key-row.model';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The texts and requests of the service accounts and their keys.
 */
export abstract class ServiceAccountUtilities {
    /**
     * Resolves the text of chosen values, like the roles of an account: the labels the app gave them, a value it gave
     * none as it is.
     * @param values - The values.
     * @param options - The options they were chosen from.
     * @param none - What says there are none.
     * @returns The labels, separated by commas, or none.
     */
    static resolveValuesText(values: string[], options: InputOption<string>[], none: string): string {
        return !values.length
            ? none
            : values.map(value => options.find(option => option.value === value)?.label ?? value).join(', ');
    }

    /**
     * Resolves a key as its list shows it.
     * @param apiKey - The key.
     * @param permissions - The permissions the app names.
     * @param activeTenantId - The tenant the user acts in, or undefined outside of one.
     * @param labels - The texts.
     * @param dateTimeFormat - How moments show.
     * @returns The key with its texts.
     */
    static resolveApiKeyRow(
        apiKey: ServiceAccountApiKeyModel,
        permissions: InputOption<string>[],
        activeTenantId: string | undefined,
        labels: ServiceAccountsLabels,
        dateTimeFormat: Intl.DateTimeFormat
    ): ServiceAccountApiKeyRow {
        return {
            apiKey,
            permissions: this.resolveValuesText(apiKey.permissions, permissions, labels.none),
            actsIn: this.resolveActsIn(apiKey, activeTenantId, labels),
            expiresAt: apiKey.expiresAt == undefined ? labels.neverExpires : dateTimeFormat.format(new Date(apiKey.expiresAt)),
            lastUsedAt: apiKey.lastUsedAt == undefined ? labels.neverUsed : dateTimeFormat.format(new Date(apiKey.lastUsedAt)),
            createdAt: dateTimeFormat.format(new Date(apiKey.createdAt))
        };
    }

    /**
     * Resolves the key the api creates from the values of its form.
     * @param values - The values of the form.
     * @param activeTenantId - The tenant the user acts in, which the key is bound to when the form says so.
     * @returns The key to create.
     */
    static resolveNewApiKey(values: Partial<NewServiceAccountApiKey>, activeTenantId: string | undefined): NewServiceAccountApiKeyModel {
        const expiresOn: Date | undefined = values.expiresOn;
        const tenantId: string | undefined = values.bindToTenant === true ? activeTenantId : undefined;
        return {
            name: values.name?.trim() ?? '',
            permissions: values.permissions ?? [],
            ...tenantId == undefined ? {} : { tenantId },
            // at the end of the day, which is when the next one begins
            ...expiresOn == undefined
                ? {}
                : { expiresAt: new Date(expiresOn.getFullYear(), expiresOn.getMonth(), expiresOn.getDate() + 1).toISOString() },
            requireDpop: values.requireDpop === true
        };
    }

    private static resolveActsIn(
        apiKey: ServiceAccountApiKeyModel,
        activeTenantId: string | undefined,
        labels: ServiceAccountsLabels
    ): string {
        if (apiKey.tenantId == undefined) {
            return labels.everyTenant;
        }
        return apiKey.tenantId === activeTenantId ? labels.thisTenant : labels.otherTenant;
    }
}