import { EntityDefinition, EntityPropertyDefinition, PropertyDefinition } from '@service-soft/entity-form-definitions';
import { EntityDefinitionsConfig, EntityDefinitionUtilities } from '@service-soft/ngx-entity/entity';
import { DataListItem } from '@service-soft/ui/data-list';
import { BookkeepingConformanceAccountRowModel,
    BookkeepingConformanceAccountsModel,
    BookkeepingConformanceFormModel,
    BookkeepingConformanceValuesModel,
    BookkeepingFiscalYearRequirementModel,
    ZIBRI_BOOKKEEPING_ACCOUNT_FIELD, ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD } from 'zibri-contract';

import { ConformanceAccountField } from './conformance-account-field.model';
import { ConformanceValuesForm } from './conformance-values-form.model';
import { FiscalYearRequirementUtilities } from './fiscal-year-requirement.utilities';

// the prefixes of the paths of the values and the accounts of a conformance in a requirement.
const VALUES_PREFIX: string = 'conformanceValues.';
const ACCOUNTS_PREFIX: string = 'postingRules.conformanceAccounts.';

/**
 * The forms of what the conformances applying to a fiscal year ask for, as the api answers them in `conformanceForms`:
 * the values of the fiscal year, like the average number of employees of a corporation, and the accounts of its posting
 * rules, like the legal reserve of a UG. Their texts are in the language of the api, so a conformance the library
 * doesn't know shows like one it does.
 */
export abstract class ConformanceFormUtilities {
    /**
     * Resolves the forms of the values of the fiscal year, with each value the api requires on its own required. For a
     * fiscal year that is added, it leaves out each value naming a journal entry of that year, itself or inside, like the
     * rows of a list, as a new year has no entries. A form without values to ask for is left out, so its group doesn't show empty.
     * @param forms - The forms of the api.
     * @param requirements - The requirements of the api.
     * @param config - The callbacks, relations and components of the app, see provideEntityDefinitions of ngx-entity and
     * provideBookkeepingEntityDefinitions.
     * @param newYear - Whether the fiscal year is added, rather than one that exists.
     * @returns The forms of the conformances that ask the fiscal year for values.
     */
    static resolveValuesForms(
        forms: BookkeepingConformanceFormModel[],
        requirements: BookkeepingFiscalYearRequirementModel[],
        config: EntityDefinitionsConfig,
        newYear: boolean = false
    ): ConformanceValuesForm[] {
        return forms.flatMap(form => {
            const definition: EntityDefinition | null | undefined = form.fiscalYearValues;
            const properties: EntityPropertyDefinition[] = (definition?.properties ?? [])
                .filter(property => !newYear || !this.resolveNamesOwnEntry(property.definition));
            if (definition == undefined || !properties.length) {
                return [];
            }
            const required: EntityDefinition = {
                ...definition,
                properties: properties.map(property => FiscalYearRequirementUtilities
                    .resolveRequired(requirements, `${VALUES_PREFIX}${form.conformance}.${property.key}`)
                    ? { ...property, definition: { ...property.definition, required: true } }
                    : property)
            };
            return [{ conformance: form.conformance, entity: EntityDefinitionUtilities.resolveEntityClass(required, config) }];
        });
    }

    /**
     * Resolves the accounts the conformances ask of the posting rules.
     * @param forms - The forms of the api.
     * @param requirements - The requirements of the api.
     * @returns The accounts, in the order of the forms.
     */
    static resolveAccountFields(
        forms: BookkeepingConformanceFormModel[],
        requirements: BookkeepingFiscalYearRequirementModel[]
    ): ConformanceAccountField[] {
        return forms.flatMap(form => (form.postingRuleAccounts?.properties ?? []).map(property => ({
            conformance: form.conformance,
            key: property.key,
            label: this.getLabel(property),
            description: typeof property.definition.description === 'string' ? property.definition.description : undefined,
            required: FiscalYearRequirementUtilities.resolveRequired(requirements, `${ACCOUNTS_PREFIX}${form.conformance}.${property.key}`),
            multiple: property.definition.type === 'array',
            row: this.findRow(property.definition)
        })));
    }

    /**
     * Resolves the values of the conformances as a list shows them: each with the text of its form and of its option,
     * a journal entry or an account by what it is called, see resolveEntryIds and resolveShowsAccount, and with its key where no form names it, like while the
     * forms couldn't be loaded. A list of objects, like the claims the shareholders waived, shows an item for each value
     * of each of its rows, like `Claims the shareholders waived · 1 · Worth of the claim`, and an object one for each of
     * its values.
     * @param forms - The forms of the api.
     * @param values - The values of the fiscal year.
     * @param namedLabels - What each journal entry and account is called, by its id, see JournalEntryOptionUtilities and
     * BookkeepingAccountUtilities. Its id shows for
     * one it doesn't have, like while they load.
     * @returns The items of the values that are given.
     */
    static resolveValueItems(
        forms: BookkeepingConformanceFormModel[],
        values: BookkeepingConformanceValuesModel | null | undefined,
        namedLabels: ReadonlyMap<string, string>
    ): DataListItem[] {
        return Object.entries(values ?? {}).flatMap(([conformance, ofConformance]) => {
            const properties: EntityPropertyDefinition[]
                = forms.find(form => form.conformance === conformance)?.fiscalYearValues?.properties ?? [];
            return Object.entries(ofConformance ?? {}).flatMap(([key, value]) => {
                const property: EntityPropertyDefinition | undefined = properties.find(p => p.key === key);
                return this.resolveItems(property == undefined ? key : this.getLabel(property), property?.definition, value, namedLabels);
            });
        });
    }

    /**
     * Resolves the accounts of the conformances as a list shows them, with the text of their form, and their key where no
     * form names them. A list of accounts shows in one item, and so do rows naming one each, like `4166 Pensions: GF-1`.
     * @param forms - The forms of the api.
     * @param accounts - The accounts of the posting rules.
     * @param accountLabels - What each account is called, by its id.
     * @returns The items of the accounts that are given.
     */
    static resolveAccountItems(
        forms: BookkeepingConformanceFormModel[],
        accounts: BookkeepingConformanceAccountsModel | null | undefined,
        accountLabels: ReadonlyMap<string, string>
    ): DataListItem[] {
        return Object.entries(accounts ?? {}).flatMap(([conformance, ofConformance]) => {
            const properties: EntityPropertyDefinition[]
                = forms.find(form => form.conformance === conformance)?.postingRuleAccounts?.properties ?? [];
            return Object.entries(ofConformance ?? {}).flatMap(([key, accountIds]) => {
                const property: EntityPropertyDefinition | undefined = properties.find(p => p.key === key);
                const rowProperties: EntityPropertyDefinition[] = property == undefined
                    ? []
                    : this.findRow(property.definition)?.properties ?? [];
                const listed: (string | BookkeepingConformanceAccountRowModel)[] = accountIds == undefined ? [] : [accountIds].flat();
                return listed.length
                    ? [
                        {
                            label: property == undefined ? key : this.getLabel(property),
                            value: listed
                                .map(item => typeof item === 'string'
                                    ? accountLabels.get(item) ?? item
                                    : this.resolveAccountRow(item, rowProperties, accountLabels))
                                .join('; ')
                        }
                    ]
                    : [];
            });
        });
    }

    /**
     * Finds what the value or account of a conformance at a path of a requirement is called.
     * @param forms - The forms of the api.
     * @param path - The path, like `conformanceValues.hgb-corporation.averageEmployees`.
     * @returns The text of its form, or undefined for a path of no form.
     */
    static findLabel(forms: BookkeepingConformanceFormModel[], path: string): string | undefined {
        const ofValues: boolean = path.startsWith(VALUES_PREFIX);
        if (!ofValues && !path.startsWith(ACCOUNTS_PREFIX)) {
            return undefined;
        }
        // the name of a conformance has no dot, like hgb-corporation
        const [conformance, key] = path.slice(ofValues ? VALUES_PREFIX.length : ACCOUNTS_PREFIX.length).split('.');
        const form: BookkeepingConformanceFormModel | undefined = forms.find(f => f.conformance === conformance);
        const property: EntityPropertyDefinition | undefined = (ofValues ? form?.fiscalYearValues : form?.postingRuleAccounts)
            ?.properties.find(p => p.key === key);
        return property == undefined ? undefined : this.getLabel(property);
    }

    /**
     * Resolves the paths of the values of the fiscal year naming a journal entry of that year, itself or inside, which a fiscal year
     * that is added neither shows, nor sends, nor requires, as a new year has no entries.
     * @param forms - The forms of the api.
     * @returns The paths, like `conformanceValues.claim-waivers.waivedEntryId`.
     */
    static resolveEntryPaths(forms: BookkeepingConformanceFormModel[]): string[] {
        return forms.flatMap(form => (form.fiscalYearValues?.properties ?? [])
            .filter(property => this.resolveNamesOwnEntry(property.definition))
            .map(property => `${VALUES_PREFIX}${form.conformance}.${property.key}`));
    }

    /**
     * Resolves the journal entries the values of the fiscal year name, themselves or inside, like the rows of a list, which
     * a list shows by what they are called, see resolveValueItems.
     * @param forms - The forms of the api.
     * @param values - The values of the fiscal year.
     * @returns The id of each entry, once.
     */
    static resolveEntryIds(
        forms: BookkeepingConformanceFormModel[],
        values: BookkeepingConformanceValuesModel | null | undefined
    ): string[] {
        return [...new Set(forms.flatMap(form => this.findEntryIds(form.fiscalYearValues?.properties ?? [], values?.[form.conformance])))];
    }

    /**
     * Resolves whether a value of the fiscal year names an account, itself or inside, like the rows of a list, which a list
     * shows by what it is called, see resolveValueItems.
     * @param forms - The forms of the api.
     * @returns Whether one does.
     */
    static resolveShowsAccount(forms: BookkeepingConformanceFormModel[]): boolean {
        return forms.some(form => (form.fiscalYearValues?.properties ?? [])
            .some(property => this.resolveNamesField(property.definition, component => component === ZIBRI_BOOKKEEPING_ACCOUNT_FIELD)));
    }

    /**
     * Resolves whether a definition names a journal entry of the fiscal year itself, with the component
     * `ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD` and not the entries of every fiscal year, itself or inside, like an item of an
     * array or a property of an object.
     * @param value - The definition, or a part of it.
     * @returns Whether it does.
     */
    static resolveNamesOwnEntry(value: unknown): boolean {
        return this.resolveNamesField(
            value,
            (component, data) => component === ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD && !this.resolveOffersEveryFiscalYear(data)
        );
    }

    /**
     * Resolves whether the field of a journal entry offers the entries of every fiscal year, by `everyFiscalYear` of the
     * data of its property.
     * @param data - The data.
     * @returns Whether it does.
     */
    static resolveOffersEveryFiscalYear(data: unknown): boolean {
        return typeof data === 'object' && data != undefined && 'everyFiscalYear' in data && data.everyFiscalYear === true;
    }

    // whether a definition, or a part of it, has a field that matches by its component and its data, itself or inside.
    private static resolveNamesField(value: unknown, matches: (component: unknown, data: unknown) => boolean): boolean {
        if (typeof value !== 'object' || value == undefined) {
            return false;
        }
        if ('type' in value && value.type === 'custom') {
            return 'component' in value && matches(value.component, 'data' in value ? value.data : undefined);
        }
        return Object.values(value).some(nested => this.resolveNamesField(nested, matches));
    }

    // the ids of the entries the values of an object name, themselves or inside.
    private static findEntryIds(properties: EntityPropertyDefinition[], value: unknown): string[] {
        if (typeof value !== 'object' || value == undefined) {
            return [];
        }
        return Object.entries(value).flatMap(([key, nested]) => {
            const definition: PropertyDefinition | undefined = properties.find(p => p.key === key)?.definition;
            if (definition?.type === 'custom') {
                return definition.component === ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD && typeof nested === 'string' ? [nested] : [];
            }
            if (definition?.type === 'object') {
                return this.findEntryIds(definition.cls.properties, nested);
            }
            const row: EntityDefinition | undefined = definition == undefined ? undefined : this.findRow(definition);
            return row != undefined && Array.isArray(nested) ? nested.flatMap(item => this.findEntryIds(row.properties, item)) : [];
        });
    }

    // the form of a row of a list of objects, none for another definition.
    private static findRow(definition: PropertyDefinition): EntityDefinition | undefined {
        return definition.type === 'array' && definition.items.type === 'object' ? definition.items.cls : undefined;
    }

    // the text of a row naming an account: what the account is called, and what else the row says of it.
    private static resolveAccountRow(
        row: BookkeepingConformanceAccountRowModel,
        properties: EntityPropertyDefinition[],
        accountLabels: ReadonlyMap<string, string>
    ): string {
        const others: string[] = Object.entries(row)
            .filter(([key, value]) => key !== 'accountId' && value != undefined)
            .map(([key, value]) => {
                const property: EntityPropertyDefinition | undefined = properties.find(p => p.key === key);
                return String(this.resolveValue(property?.definition, value, new Map()));
            });
        const account: string = accountLabels.get(row.accountId) ?? row.accountId;
        return others.length ? `${account}: ${others.join(', ')}` : account;
    }

    // whether a value is a journal entry or an account itself, with the component of the field of one.
    private static resolveIsNamed(definition: PropertyDefinition): boolean {
        return definition.type === 'custom'
            && [ZIBRI_BOOKKEEPING_ACCOUNT_FIELD, ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD].includes(definition.component);
    }

    // the text of a property, its key for one an app resolves, which an api of zibri doesn't send here.
    private static getLabel(property: EntityPropertyDefinition): string {
        return typeof property.definition.displayName === 'string' ? property.definition.displayName : property.key;
    }

    // the items of a value: one for each value of each row of a list of objects, and of an object, else one, none for a
    // value not given.
    private static resolveItems(
        label: string,
        definition: PropertyDefinition | undefined,
        value: unknown,
        namedLabels: ReadonlyMap<string, string>
    ): DataListItem[] {
        if (value == undefined) {
            return [];
        }
        if (definition?.type === 'array' && definition.items.type === 'object' && Array.isArray(value)) {
            const rowProperties: EntityPropertyDefinition[] = definition.items.cls.properties;
            return value.flatMap((row, index) => this.resolveObjectItems(`${label} · ${index + 1}`, rowProperties, row, namedLabels));
        }
        if (definition?.type === 'object') {
            return this.resolveObjectItems(label, definition.cls.properties, value, namedLabels);
        }
        return [{ label, value: this.resolveValue(definition, value, namedLabels) }];
    }

    // the items of each value of an object, named after the item it is in, one as a whole for a value that is none.
    private static resolveObjectItems(
        label: string,
        properties: EntityPropertyDefinition[],
        value: unknown,
        namedLabels: ReadonlyMap<string, string>
    ): DataListItem[] {
        if (typeof value !== 'object' || value == undefined) {
            return this.resolveItems(label, undefined, value, namedLabels);
        }
        return Object.entries(value).flatMap(([key, nested]) => {
            const property: EntityPropertyDefinition | undefined = properties.find(p => p.key === key);
            const name: string = property == undefined ? key : this.getLabel(property);
            return this.resolveItems(`${label} · ${name}`, property?.definition, nested, namedLabels);
        });
    }

    // a value as the list writes it: the text of its option, what a journal entry or an account is called, a number or a text as it is.
    private static resolveValue(
        definition: PropertyDefinition | undefined,
        value: unknown,
        namedLabels: ReadonlyMap<string, string>
    ): string | number {
        if (typeof value === 'number') {
            return value;
        }
        const text: string = typeof value === 'string' ? value : JSON.stringify(value);
        if (definition != undefined && this.resolveIsNamed(definition)) {
            return namedLabels.get(text) ?? text;
        }
        return definition?.type === 'string' ? definition.enumLabels[text] ?? text : text;
    }
}