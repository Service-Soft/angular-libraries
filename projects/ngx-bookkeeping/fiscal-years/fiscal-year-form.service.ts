import { computed, effect, ErrorHandler, inject, Injectable, Injector, resource, ResourceRef, runInInjectionContext, signal, Signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingBankAccountOption, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingService, JournalEntryOptionUtilities } from '@service-soft/ngx-bookkeeping/api';
import { StringOption } from '@service-soft/ngx-entity/entity';
import { BookkeepingConformanceFormModel, BookkeepingFiscalYearRequirementModel, BookkeepingFiscalYearRequirementsModel, JournalEntryDetailsModel, PostingRulesModel, VatUnchargedKindModel } from 'zibri-contract';

import { FiscalYearRequirementUtilities } from './fiscal-year-requirement.utilities';

/**
 * What the forms of a fiscal year depend on beside their values: what the api requires of it, which posting rules apply
 * to it and what the conformances applying ask for, as it answers them in `answer`, and the bank accounts of the app.
 * The dialogs of the fiscal years provide it and set the answer; the properties of their forms read it in their
 * injection context.
 */
@Injectable()
export class FiscalYearFormService {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly injector: Injector = inject(Injector);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    // the entries of a fiscal year by its id, and those of every one by undefined.
    private readonly entries: Map<string | undefined, Promise<JournalEntryDetailsModel[]>> = new Map();

    /**
     * What the api answered the fiscal year needs. Undefined until it is loaded: nothing is required, and every rule
     * shows.
     */
    readonly answer: WritableSignal<BookkeepingFiscalYearRequirementsModel | undefined> = signal(undefined);

    /**
     * Whether the fiscal year is the first of the books, whose period asks for its first day as well.
     */
    readonly isFirst: WritableSignal<boolean> = signal(false);

    /**
     * Whether another fiscal year follows the one the dialog changes, so its end stays.
     */
    readonly isFollowed: WritableSignal<boolean> = signal(false);

    /**
     * The last day the user chose for the fiscal year the dialog changes, as the date inputs hold it, which the api is
     * asked again what the year needs with. Undefined while it is the one the year has.
     */
    readonly end: WritableSignal<Date | undefined> = signal(undefined);

    /**
     * The bank accounts of the app, by `resolveBankAccounts` of the config, none without it.
     */
    readonly bankAccounts: ResourceRef<BookkeepingBankAccountOption[] | undefined> = resource({
        loader: async () => {
            const resolveBankAccounts: (() => Promise<BookkeepingBankAccountOption[]>) | undefined = this.config.resolveBankAccounts;
            return resolveBankAccounts == undefined ? [] : await runInInjectionContext(this.injector, resolveBankAccounts);
        }
    });

    /**
     * The bank accounts of the app as the options of a select, none while they load.
     */
    readonly bankAccountOptions: Signal<StringOption[]> = computed(() => {
        const bankAccounts: BookkeepingBankAccountOption[] = this.bankAccounts.hasValue() ? this.bankAccounts.value() ?? [] : [];
        return bankAccounts.map(bankAccount => ({ label: bankAccount.label, value: bankAccount.id }));
    });

    /**
     * Whether the app has no bank account, once they are loaded.
     */
    readonly hasNoBankAccounts: Signal<boolean> = computed(() => this.bankAccounts.hasValue() && this.bankAccountOptions().length === 0);

    private readonly loadedUnchargedKinds: ResourceRef<VatUnchargedKindModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.findVatUnchargedKinds()
    });

    /**
     * What may be sold without VAT although it isn't exempt, none while it loads and for an api that doesn't tell it apart.
     */
    readonly unchargedKinds: Signal<VatUnchargedKindModel[]> = computed(() => {
        return this.loadedUnchargedKinds.hasValue() ? this.loadedUnchargedKinds.value() ?? [] : [];
    });

    /**
     * What the api requires of the fiscal year, none until it is loaded.
     */
    readonly requirements: Signal<BookkeepingFiscalYearRequirementModel[]> = computed(() => this.answer()?.requirements ?? []);

    /**
     * The forms of what the conformances applying ask for, none until they are loaded.
     */
    readonly forms: Signal<BookkeepingConformanceFormModel[]> = computed(() => this.answer()?.conformanceForms ?? []);

    constructor() {
        const errorHandler: ErrorHandler = inject(ErrorHandler);
        effect(() => {
            // the rules keep what they are only for, which just can't be changed without
            const error: Error | undefined = this.loadedUnchargedKinds.error();
            if (error != undefined) {
                errorHandler.handleError(error);
            }
        });
    }

    /**
     * Resolves whether a value of the fiscal year needs to be given on its own.
     * @param path - The path of the value, like `balanceSheetNote`.
     * @returns Whether a requirement names only that path.
     */
    resolveRequired(path: string): boolean {
        return FiscalYearRequirementUtilities.resolveRequired(this.requirements(), path);
    }

    /**
     * Resolves whether a rule of the posting rules needs to be given on its own.
     * @param rule - The rule, like `receivablesAccountId`.
     * @returns Whether a requirement names only that rule.
     */
    resolveRuleRequired(rule: keyof PostingRulesModel): boolean {
        return FiscalYearRequirementUtilities.resolveRuleRequired(this.requirements(), rule);
    }

    /**
     * Resolves whether a rule of the posting rules applies to the fiscal year, which every one does until the api
     * answered. The rules of the bank accounts only apply with `resolveBankAccounts` of the config.
     * @param rule - The rule, like `outputTaxAccounts`.
     * @returns Whether its field shows.
     */
    resolveRuleShown(rule: keyof PostingRulesModel): boolean {
        const fields: (keyof PostingRulesModel)[] | undefined = this.answer()?.postingRuleFields;
        return (rule !== 'bankAccounts' || this.config.resolveBankAccounts != undefined) && (fields == undefined || fields.includes(rule));
    }

    /**
     * Resolves what a revenue account of a VAT category can be the one of only.
     * @param categoryCode - The code of the category, undefined while it is open.
     * @returns The options, none for a category with VAT or exempt from it, and while they load.
     */
    resolveSaleKindOptions(categoryCode: string | undefined): StringOption[] {
        return this.unchargedKinds()
            .filter(({ categoryCodes }) => categoryCode != undefined && categoryCodes.includes(categoryCode))
            .map(({ name, displayName, description }) => ({ value: name, label: displayName, description }));
    }

    /**
     * Resolves the entries the fields of the form offer, loaded once for all of them, as each row of a list has a field of
     * its own. Entries that couldn't be loaded are loaded again the next time.
     * @param fiscalYearId - The fiscal year of the entries, or undefined for those of every one, the latest first.
     * @returns The entries.
     */
    async resolveEntries(fiscalYearId: string | undefined): Promise<JournalEntryDetailsModel[]> {
        const loaded: Promise<JournalEntryDetailsModel[]> = this.entries.get(fiscalYearId) ?? JournalEntryOptionUtilities.resolveEntries(
            this.bookkeepingService,
            fiscalYearId == undefined ? { order: 'DESC' } : { fiscalYearId }
        );
        this.entries.set(fiscalYearId, loaded);
        try {
            return await loaded;
        }
        catch (error) {
            this.entries.delete(fiscalYearId);
            throw error;
        }
    }

    /**
     * Resolves the last day a fiscal year may end on, the most months the api allows after its start.
     * @param start - The first day of the fiscal year, as the date inputs hold it.
     * @returns The day as the date inputs hold it, or undefined without a start or before the api answered.
     */
    resolveMaxEnd(start: Date | undefined): Date | undefined {
        const maxMonths: number | undefined = this.answer()?.maxMonths;
        return start == undefined || maxMonths == undefined
            ? undefined
            : BookkeepingDayUtilities.resolveLocalDate(
                BookkeepingDayUtilities.resolvePeriodEnd(BookkeepingDayUtilities.resolveDay(start), maxMonths)
            );
    }
}