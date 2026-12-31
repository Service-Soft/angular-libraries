import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingConfig, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { EntityClass, EntityDefinitionsConfig, EntityDefinitionUtilities, Property, PropertyPosition } from '@service-soft/ngx-entity/entity';
import { BookkeepingConformanceFormModel, BookkeepingFiscalYearRequirementModel, PostingRulesModel, VatUnchargedKindModel } from 'zibri-contract';

import { ConformanceAccountField } from './conformance-account-field.model';
import { ConformanceFormUtilities } from './conformance-form.utilities';
import { ConformanceValuesForm } from './conformance-values-form.model';
import { FiscalYearDetails } from './fiscal-year-details.model';
import { FiscalYearEdit } from './fiscal-year-edit.model';
import { FiscalYearFormService } from './fiscal-year-form.service';
import { PostingRuleRevenue } from './posting-rule-revenue.model';
import { POSTING_RULES_POSITION, PostingRules } from './posting-rules.model';

// the lists of the posting rules only an api with write-offs or VAT methods has
const OPTIONAL_LISTS: ('badDebtAccounts' | 'outputTaxNotDueAccounts' | 'inputTaxNotDueAccounts' | 'vatSettlementAccountIds')[] = [
    'badDebtAccounts',
    'outputTaxNotDueAccounts',
    'inputTaxNotDueAccounts',
    'vatSettlementAccountIds'
];

// the accounts of the posting rules only an api with write-offs, other currencies or a register of the fixed assets has
const OPTIONAL_ACCOUNTS: (
    'badDebtRecoveryAccountId' | 'exchangeLossAccountId' | 'exchangeGainAccountId' | 'depreciationAccountId' | 'fixedAssetDisposalAccountId'
    | 'fixedAssetWriteDownAccountId' | 'fixedAssetWriteUpAccountId'
)[] = [
    'badDebtRecoveryAccountId',
    'exchangeLossAccountId',
    'exchangeGainAccountId',
    'depreciationAccountId',
    'fixedAssetDisposalAccountId',
    'fixedAssetWriteDownAccountId',
    'fixedAssetWriteUpAccountId'
];

/**
 * Where the details show in the form of a fiscal year: on its first tab.
 */
const DETAILS_POSITION: PropertyPosition = { tab: 1, tabName: () => getConfig().labels.fiscalYears.details };

/**
 * The classes of the forms of a fiscal year, which depend on the forms of what the conformances applying ask for, as
 * the api answers them in `conformanceForms`: each conformance a group of its own, named like in the config, inside one
 * group of all of them. Their texts are in the language of the api, so a conformance the library doesn't know shows like
 * one it does. What the api requires on its own of them is required.
 */
export abstract class FiscalYearFormUtilities {
    /**
     * Resolves the class of what a fiscal year that is added holds for its statements: the values the conformances ask
     * for, without those naming a journal entry, as it has none yet, and the note below the balance sheet.
     * @param forms - The forms of the api.
     * @param requirements - The requirements of the api.
     * @param config - The callbacks and relations of the app, see provideEntityDefinitions of ngx-entity.
     * @returns The class.
     */
    static resolveDetailsClass(
        forms: BookkeepingConformanceFormModel[],
        requirements: BookkeepingFiscalYearRequirementModel[],
        config: EntityDefinitionsConfig
    ): EntityClass<FiscalYearDetails> {
        /**
         * The details, with the properties of the forms.
         */
        class Details extends FiscalYearDetails {}
        this.addDetails(Details.prototype, forms, requirements, config, true);
        return Details;
    }

    /**
     * Resolves the class of the posting rules, with the accounts the conformances ask for.
     * @param forms - The forms of the api.
     * @param requirements - The requirements of the api.
     * @param config - The callbacks and relations of the app, see provideEntityDefinitions of ngx-entity.
     * @returns The class.
     */
    static resolvePostingRulesClass(
        forms: BookkeepingConformanceFormModel[],
        requirements: BookkeepingFiscalYearRequirementModel[],
        config: EntityDefinitionsConfig
    ): EntityClass<PostingRules> {
        /**
         * The posting rules, with the accounts of the forms.
         */
        class Rules extends PostingRules {}
        this.addConformanceAccounts(Rules.prototype, forms, requirements, config);
        return Rules;
    }

    /**
     * Resolves the class of an open fiscal year as the dialog that changes it shows it: its details on the first tab,
     * its posting rules on the second.
     * @param forms - The forms of the api.
     * @param requirements - The requirements of the api.
     * @param config - The callbacks and relations of the app, see provideEntityDefinitions of ngx-entity.
     * @returns The class.
     */
    static resolveEditClass(
        forms: BookkeepingConformanceFormModel[],
        requirements: BookkeepingFiscalYearRequirementModel[],
        config: EntityDefinitionsConfig
    ): EntityClass<FiscalYearEdit> {
        /**
         * The fiscal year, with the properties of the forms.
         */
        class Edit extends FiscalYearEdit {}
        this.addConformanceAccounts(Edit.prototype, forms, requirements, config);
        this.addEnd(Edit.prototype);
        this.addDetails(Edit.prototype, forms, requirements, config, false);
        return Edit;
    }

    /**
     * Resolves the values of the form of posting rules, without the nulls of the api, which an empty field has as
     * undefined.
     * @param rules - The rules, as the api answers them, or none.
     * @returns The values.
     */
    static resolvePostingRulesValues(rules: PostingRulesModel | null | undefined): PostingRules {
        return {
            ...rules,
            receivablesAccountId: rules?.receivablesAccountId ?? undefined,
            payablesAccountId: rules?.payablesAccountId ?? undefined,
            revenueAccounts: (rules?.revenueAccounts ?? []).map(rule => ({ ...rule, saleKind: rule.saleKind ?? undefined })),
            purchaseAccounts: rules?.purchaseAccounts ?? [],
            outputTaxAccounts: rules?.outputTaxAccounts ?? [],
            inputTaxAccounts: rules?.inputTaxAccounts ?? [],
            paymentDifferenceAccounts: rules?.paymentDifferenceAccounts ?? [],
            badDebtAccounts: rules?.badDebtAccounts ?? [],
            outputTaxNotDueAccounts: rules?.outputTaxNotDueAccounts ?? [],
            inputTaxNotDueAccounts: rules?.inputTaxNotDueAccounts ?? [],
            vatSettlementAccountIds: rules?.vatSettlementAccountIds ?? [],
            badDebtRecoveryAccountId: rules?.badDebtRecoveryAccountId ?? undefined,
            exchangeLossAccountId: rules?.exchangeLossAccountId ?? undefined,
            exchangeGainAccountId: rules?.exchangeGainAccountId ?? undefined,
            depreciationAccountId: rules?.depreciationAccountId ?? undefined,
            fixedAssetDisposalAccountId: rules?.fixedAssetDisposalAccountId ?? undefined,
            fixedAssetWriteDownAccountId: rules?.fixedAssetWriteDownAccountId ?? undefined,
            fixedAssetWriteUpAccountId: rules?.fixedAssetWriteUpAccountId ?? undefined,
            fixedAssetAccounts: (rules?.fixedAssetAccounts ?? []).map(rule => ({
                accountIds: rule.accountIds,
                depreciationAccountId: rule.depreciationAccountId ?? undefined,
                writeDownAccountId: rule.writeDownAccountId ?? undefined,
                writeUpAccountId: rule.writeUpAccountId ?? undefined
            })),
            bankAccounts: rules?.bankAccounts ?? [],
            conformanceAccounts: rules?.conformanceAccounts ?? undefined
        };
    }

    /* eslint-disable unicorn/no-null -- the api takes null for a value the rules no longer have */
    /**
     * Resolves the posting rules of the values of their form, as the api takes them.
     * @param values - The values of the form.
     * @param kept - The rules the values change, whose values the form doesn't show stay, like those of an older version
     * of the api.
     * @param unchargedKinds - What may be sold without VAT, by which a revenue account drops the kind of a category it had
     * before the user chose another. None by default.
     * @returns The rules.
     */
    static resolvePostingRules(
        values: Partial<PostingRules>,
        kept?: PostingRulesModel,
        unchargedKinds: VatUnchargedKindModel[] = []
    ): PostingRulesModel {
        const isOfCategory: (rule: PostingRuleRevenue) => boolean = ({ saleKind, categoryCode }) => {
            return unchargedKinds.find(({ name }) => name === saleKind)?.categoryCodes.includes(categoryCode) !== false;
        };
        return {
            ...kept,
            receivablesAccountId: values.receivablesAccountId ?? null,
            payablesAccountId: values.payablesAccountId ?? null,
            // an older version of the api doesn't know the kind, which is only sent where there is one
            revenueAccounts: (values.revenueAccounts ?? []).map(({ saleKind, ...rule }) => ({
                ...rule,
                ...saleKind != undefined && isOfCategory({ ...rule, saleKind }) ? { saleKind } : {}
            })),
            purchaseAccounts: values.purchaseAccounts ?? [],
            outputTaxAccounts: values.outputTaxAccounts ?? [],
            inputTaxAccounts: values.inputTaxAccounts ?? [],
            paymentDifferenceAccounts: values.paymentDifferenceAccounts ?? [],
            bankAccounts: values.bankAccounts ?? [],
            conformanceAccounts: values.conformanceAccounts ?? null,
            ...Object.fromEntries(OPTIONAL_LISTS
                .filter(key => values[key]?.length || kept?.[key] != undefined)
                .map(key => [key, values[key] ?? []])),
            ...this.resolveOptionalAccounts(values, kept),
            ...this.resolveFixedAssetAccounts(values, kept)
        };
    }

    // the accounts by asset account, which an older version of the api doesn't know: only sent once there are or were some.
    private static resolveFixedAssetAccounts(
        values: Partial<PostingRules>,
        kept: PostingRulesModel | undefined
    ): Pick<PostingRulesModel, 'fixedAssetAccounts'> {
        if (!values.fixedAssetAccounts?.length && kept?.fixedAssetAccounts == undefined) {
            return {};
        }
        return {
            fixedAssetAccounts: (values.fixedAssetAccounts ?? []).map(rule => ({
                accountIds: rule.accountIds,
                depreciationAccountId: rule.depreciationAccountId ?? null,
                writeDownAccountId: rule.writeDownAccountId ?? null,
                writeUpAccountId: rule.writeUpAccountId ?? null
            }))
        };
    }

    // the accounts an older version of the api doesn't know, which are only sent once one of them is or was set.
    private static resolveOptionalAccounts(
        values: Partial<PostingRules>,
        kept: PostingRulesModel | undefined
    ): Partial<PostingRulesModel> {
        return Object.fromEntries(OPTIONAL_ACCOUNTS
            .filter(key => values[key] != undefined || kept?.[key] != undefined)
            .map(key => [key, values[key] ?? null]));
    }
    /* eslint-enable unicorn/no-null */

    // the last day of an open fiscal year, from its first day up to the most months the api allows, which stays while
    // another follows. Once the user changed it, the api is asked again what the year needs with it, like a corporation
    // that changes its fiscal year by it saying why it may.
    private static addEnd(prototype: FiscalYearEdit): void {
        Property.date<FiscalYearEdit>({
            displayName: () => getConfig().labels.fiscalYears.end,
            description: () => inject(FiscalYearFormService).isFollowed()
                ? getConfig().labels.fiscalYears.followedEndHint
                : getConfig().labels.fiscalYears.changeEndHint,
            readonly: () => inject(FiscalYearFormService).isFollowed(),
            after: edit => edit.start,
            before: edit => inject(FiscalYearFormService).resolveMaxEnd(edit.start),
            change: edit => {
                inject(FiscalYearFormService).end.set(edit.end);
                return {};
            },
            position: DETAILS_POSITION
        })(prototype, 'end');
    }

    // the values of the conformances, each in a group of its own inside one of all of them, and the note. A year that is
    // added leaves out the values naming a journal entry, see ConformanceFormUtilities.resolveValuesForms.
    private static addDetails(
        prototype: FiscalYearDetails,
        forms: BookkeepingConformanceFormModel[],
        requirements: BookkeepingFiscalYearRequirementModel[],
        config: EntityDefinitionsConfig,
        newYear: boolean
    ): void {
        const valuesForms: ConformanceValuesForm[] = ConformanceFormUtilities.resolveValuesForms(forms, requirements, config, newYear);
        if (valuesForms.length) {
            /**
             * The values of the conformances, by their names.
             */
            class ConformanceValues {}
            for (const form of valuesForms) {
                Property.object<object, object>({
                    displayName: () => this.resolveConformanceLabel(form.conformance),
                    cls: () => form.entity
                })(ConformanceValues.prototype, form.conformance);
            }
            Property.object<FiscalYearDetails, object>({
                displayName: () => getConfig().labels.fiscalYears.conformanceValues,
                cls: () => ConformanceValues,
                position: DETAILS_POSITION
            })(prototype, 'conformanceValues');
        }
        Property.string<FiscalYearDetails>({
            displayName: () => getConfig().labels.fiscalYears.balanceSheetNote,
            description: () => getConfig().labels.fiscalYears.balanceSheetNoteHint,
            displayStyle: 'textarea',
            required: () => inject(FiscalYearFormService).resolveRequired('balanceSheetNote'),
            position: DETAILS_POSITION
        })(prototype, 'balanceSheetNote');
    }

    // the accounts of the conformances, each in a group of its own inside one of all of them, in the select of the
    // accounts rather than the plain text field of their forms: their definitions only say that they are ids.
    private static addConformanceAccounts(
        prototype: PostingRules,
        forms: BookkeepingConformanceFormModel[],
        requirements: BookkeepingFiscalYearRequirementModel[],
        config: EntityDefinitionsConfig
    ): void {
        const fields: ConformanceAccountField[] = ConformanceFormUtilities.resolveAccountFields(forms, requirements);
        if (!fields.length) {
            return;
        }
        /**
         * The accounts of the conformances, by their names.
         */
        class ConformanceAccounts {}
        for (const conformance of new Set(fields.map(field => field.conformance))) {
            /**
             * The accounts of one conformance, by their keys.
             */
            class AccountsOfConformance {}
            for (const field of fields.filter(candidate => candidate.conformance === conformance)) {
                this.addAccountField(AccountsOfConformance.prototype, field, config);
            }
            Property.object<object, object>({
                displayName: () => this.resolveConformanceLabel(conformance),
                cls: () => AccountsOfConformance
            })(ConformanceAccounts.prototype, conformance);
        }
        Property.object<PostingRules, object>({
            displayName: () => getConfig().labels.fiscalYears.conformanceAccounts,
            cls: () => ConformanceAccounts,
            position: POSTING_RULES_POSITION
        })(prototype, 'conformanceAccounts');
    }

    // a select of an open account, one of several, or rows with one each beside what else the form of a row asks for.
    private static addAccountField(prototype: object, field: ConformanceAccountField, config: EntityDefinitionsConfig): void {
        if (field.row != undefined) {
            const row: EntityClass<object> = EntityDefinitionUtilities.resolveEntityClass(field.row, config);
            const rowPrototype: unknown = row.prototype;
            if (typeof rowPrototype === 'object' && rowPrototype != undefined) {
                // in the place of the text field of the id
                this.addAccountSelect(rowPrototype, 'accountId', () => getConfig().labels.common.account, true);
            }
            Property.array<object>({
                displayName: field.label,
                description: field.description,
                required: field.required,
                items: {
                    type: 'object',
                    cls: () => row,
                    displayStyle: 'rows',
                    addLabel: () => getConfig().labels.fiscalYears.addRuleTo(field.label)
                }
            })(prototype, field.key);
            return;
        }
        if (field.multiple) {
            Property.array<object>({
                displayName: field.label,
                description: field.description,
                required: field.required,
                items: {
                    type: 'string',
                    restrictToOptions: true,
                    searchable: true,
                    loadOptions: async () => BookkeepingAccountUtilities.resolveOptions(await inject(BookkeepingService).resolveAccounts())
                }
            })(prototype, field.key);
            return;
        }
        this.addAccountSelect(prototype, field.key, field.label, field.required, field.description);
    }

    // a select of an open account.
    private static addAccountSelect(
        prototype: object,
        key: string,
        displayName: string | (() => string),
        required: boolean,
        description?: string
    ): void {
        Property.string<object>({
            displayName,
            description,
            required,
            displayStyle: 'autocomplete',
            restrictToOptions: true,
            // the open accounts, and the one chosen, also when it was closed since
            loadOptions: async accounts => {
                const chosen: unknown = Reflect.get(accounts, key);
                return BookkeepingAccountUtilities.resolveOptions(
                    await inject(BookkeepingService).resolveAccounts(),
                    typeof chosen === 'string' ? chosen : undefined
                );
            }
        })(prototype, key);
    }

    // what a conformance is called in the app, its name where the app doesn't name it.
    private static resolveConformanceLabel(conformance: string): string {
        return getConfig().conformances[conformance] ?? conformance;
    }
}

/**
 * Gets the config of the bookkeeping of the app, as the properties of a form run in its injection context.
 * @returns The config.
 */
function getConfig(): BookkeepingConfig {
    return inject(BOOKKEEPING_CONFIG);
}