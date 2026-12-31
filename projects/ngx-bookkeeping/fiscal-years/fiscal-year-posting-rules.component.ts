import { Component, computed, inject, Injector, input, InputSignal, resource, ResourceRef, runInInjectionContext, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingAccountUtilities,
    BookkeepingBankAccountOption,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingFiscalYearsLabels,
    BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingAccountModel,
    BookkeepingConformanceFormModel,
    FiscalYearModel,
    PostingRuleFixedAssetAccountsModel,
    PostingRuleRevenueAccountModel,
    PostingRuleSetModel,
    PostingRulesModel,
    PostingRuleTaxAccountModel,
    PostingRuleVatCategoryAccountModel,
    VatUnchargedKindModel } from 'zibri-contract';

import { ConformanceFormUtilities } from './conformance-form.utilities';

/**
 * The posting rules of a fiscal year, those of its latest rule set, read-only, like in the annual statement: the
 * accounts of the receivables and the payables, those the conformances ask for, named by their `forms`, and each list of
 * rules in one item, the account of each bank account of `resolveBankAccounts` of the config with it. The dialog that
 * changes an open fiscal year changes them.
 */
@Component({
    selector: 'ngx-fiscal-year-posting-rules',
    templateUrl: './fiscal-year-posting-rules.component.html',
    imports: [DataListComponent, HeadingComponent, LoadingDirective],
    host: { class: 'grid gap-3' }
})
export class FiscalYearPostingRulesComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly injector: Injector = inject(Injector);

    /**
     * The fiscal year.
     */
    readonly fiscalYear: InputSignal<FiscalYearModel> = input.required<FiscalYearModel>();

    /**
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The forms of what the conformances applying ask for, `conformanceForms` of `resolveFiscalYearRequirements`, which
     * name their accounts. None by default, which shows them by their keys.
     */
    readonly forms: InputSignal<BookkeepingConformanceFormModel[]> = input<BookkeepingConformanceFormModel[]>([]);

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    // what starts over with another fiscal year: the year changes when it is saved, its id doesn't.
    private readonly fiscalYearId: Signal<string> = computed(() => this.fiscalYear().id);

    /**
     * The rule sets of the fiscal year.
     */
    protected readonly ruleSets: ResourceRef<PostingRuleSetModel[] | undefined> = resource({
        params: () => this.fiscalYearId(),
        loader: async ({ params }) => await this.bookkeepingService.findPostingRuleSets(params)
    });

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    private readonly bankAccounts: ResourceRef<BookkeepingBankAccountOption[] | undefined> = resource({
        loader: async () => {
            const resolveBankAccounts: (() => Promise<BookkeepingBankAccountOption[]>) | undefined = this.config.resolveBankAccounts;
            return resolveBankAccounts == undefined ? [] : await runInInjectionContext(this.injector, resolveBankAccounts);
        }
    });

    // what the revenue accounts of something sold without VAT are only for, which most rules don't say.
    private readonly unchargedKinds: ResourceRef<VatUnchargedKindModel[] | undefined> = resource({
        params: () => this.rules()?.revenueAccounts.some(({ saleKind }) => saleKind != undefined) ? true : undefined,
        loader: async () => await this.bookkeepingService.findVatUnchargedKinds()
    });

    /**
     * Whether something the rules show couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.ruleSets, this.accounts, this.bankAccounts, this.unchargedKinds].some(loaded => loaded.error() != undefined);
    });

    /**
     * The rules of the rule set valid at the end of the fiscal year, undefined while it has none.
     */
    protected readonly rules: Signal<PostingRulesModel | undefined> = computed(() => {
        return this.ruleSets.hasValue() ? this.ruleSets.value()?.at(-1)?.rules : undefined;
    });

    /**
     * The rules, each list in one item.
     */
    protected readonly items: Signal<DataListItem[]> = computed(() => {
        const rules: PostingRulesModel | undefined = this.rules();
        if (rules == undefined) {
            return [];
        }
        const accounts: BookkeepingAccountModel[] = this.accounts.hasValue() ? this.accounts.value() ?? [] : [];
        const accountLabels: Map<string, string> = new Map(BookkeepingAccountUtilities.resolveOptions(accounts)
            .map(option => [option.value, option.label]));
        const account: (id: string | null | undefined) => string
            = id => id == undefined ? this.labels.noRules : accountLabels.get(id) ?? id;
        const list: (lines: string[]) => string = lines => lines.length ? lines.join('; ') : this.labels.noRules;
        const byCategory: (rule: PostingRuleVatCategoryAccountModel) => string
            = rule => `${rule.categoryCode} ${rule.rate} %: ${account(rule.accountId)}`;
        const kinds: VatUnchargedKindModel[] = this.unchargedKinds.hasValue() ? this.unchargedKinds.value() ?? [] : [];
        // the kind of what is sold without VAT, like 'AE 0 % (A service for a business abroad): 8336 Revenue abroad'
        const byKind: (rule: PostingRuleRevenueAccountModel) => string = rule => rule.saleKind == undefined
            ? byCategory(rule)
            : `${rule.categoryCode} ${rule.rate} % (${kinds.find(({ name }) => name === rule.saleKind)?.displayName ?? rule.saleKind}): `
                + account(rule.accountId);
        const byRate: (rule: PostingRuleTaxAccountModel) => string = rule => `${rule.rate} %: ${account(rule.accountId)}`;
        return [
            { label: this.labels.receivablesAccount, value: account(rules.receivablesAccountId) },
            { label: this.labels.payablesAccount, value: account(rules.payablesAccountId) },
            ...ConformanceFormUtilities.resolveAccountItems(this.forms(), rules.conformanceAccounts, accountLabels),
            { label: this.labels.revenueAccounts, value: list(rules.revenueAccounts.map(byKind)) },
            { label: this.labels.purchaseAccounts, value: list((rules.purchaseAccounts ?? []).map(byCategory)) },
            { label: this.labels.outputTaxAccounts, value: list(rules.outputTaxAccounts.map(byRate)) },
            { label: this.labels.inputTaxAccounts, value: list(rules.inputTaxAccounts.map(byRate)) },
            ...this.resolveVatItems(rules, account, list, byRate),
            { label: this.labels.paymentDifferenceAccounts, value: list(rules.paymentDifferenceAccounts.map(byRate)) },
            ...rules.badDebtAccounts?.length ? [{ label: this.labels.badDebtAccounts, value: list(rules.badDebtAccounts.map(byRate)) }] : [],
            ...this.resolveOptionalItems(rules, account),
            ...rules.fixedAssetAccounts?.length
                ? [{
                    label: this.labels.fixedAssetAccounts,
                    value: list(rules.fixedAssetAccounts.map(rule => this.resolveFixedAssetLine(rule, account)))
                }]
                : [],
            ...this.resolveBankItems(rules, account, list)
        ];
    });

    // the accounts only an api with VAT methods has, those that are set.
    private resolveVatItems(
        rules: PostingRulesModel,
        account: (id: string) => string,
        list: (lines: string[]) => string,
        byRate: (rule: PostingRuleTaxAccountModel) => string
    ): DataListItem[] {
        const lists: [string, string[] | undefined][] = [
            [this.labels.outputTaxNotDueAccounts, rules.outputTaxNotDueAccounts?.map(byRate)],
            [this.labels.inputTaxNotDueAccounts, rules.inputTaxNotDueAccounts?.map(byRate)],
            [this.labels.vatSettlementAccounts, rules.vatSettlementAccountIds?.map(account)]
        ];
        return lists.flatMap(([label, lines]) => lines?.length ? [{ label, value: list(lines) }] : []);
    }

    // the accounts only an api with write-offs, other currencies or a register of the fixed assets has, those that are set.
    private resolveOptionalItems(rules: PostingRulesModel, account: (id: string) => string): DataListItem[] {
        const accounts: [string, string | null | undefined][] = [
            [this.labels.badDebtRecoveryAccount, rules.badDebtRecoveryAccountId],
            [this.labels.exchangeLossAccount, rules.exchangeLossAccountId],
            [this.labels.exchangeGainAccount, rules.exchangeGainAccountId],
            [this.labels.depreciationAccount, rules.depreciationAccountId],
            [this.labels.fixedAssetDisposalAccount, rules.fixedAssetDisposalAccountId],
            [this.labels.fixedAssetWriteDownAccount, rules.fixedAssetWriteDownAccountId],
            [this.labels.fixedAssetWriteUpAccount, rules.fixedAssetWriteUpAccountId]
        ];
        return accounts.flatMap(([label, id]) => id == undefined ? [] : [{ label, value: account(id) }]);
    }

    // the asset accounts of a rule and the accounts it sets for them, like '0320 Cars: Depreciation 4832 Vehicles'.
    private resolveFixedAssetLine(rule: PostingRuleFixedAssetAccountsModel, account: (id: string) => string): string {
        const accounts: [string, string | null | undefined][] = [
            [this.labels.depreciation, rule.depreciationAccountId],
            [this.labels.writeDowns, rule.writeDownAccountId],
            [this.labels.writeUps, rule.writeUpAccountId]
        ];
        const set: string[] = accounts.flatMap(([label, id]) => id == undefined ? [] : [`${label} ${account(id)}`]);
        return `${rule.accountIds.map(account).join(', ')}: ${set.join(', ') || this.labels.noRules}`;
    }

    // the accounts of the bank accounts, with resolveBankAccounts of the config.
    private resolveBankItems(
        rules: PostingRulesModel,
        account: (id: string) => string,
        list: (lines: string[]) => string
    ): DataListItem[] {
        if (this.config.resolveBankAccounts == undefined) {
            return [];
        }
        const bankAccounts: BookkeepingBankAccountOption[] = this.bankAccounts.hasValue() ? this.bankAccounts.value() ?? [] : [];
        const bankLabels: Map<string, string> = new Map(bankAccounts.map(bankAccount => [bankAccount.id, bankAccount.label]));
        return [
            {
                label: this.labels.bankAccounts,
                value: list(rules.bankAccounts.map(
                    rule => `${bankLabels.get(rule.bankAccountId) ?? rule.bankAccountId}: ${account(rule.accountId)}`
                ))
            }
        ];
    }
}