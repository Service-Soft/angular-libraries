import { BookkeepingAmountUtilities } from '@service-soft/ngx-bookkeeping/api';
import { VatReason, VatReasonChoice, VatReasonQuestion, VatReasonUtilities } from '@service-soft/ngx-bookkeeping/vat-reason';
import { ExpenseItemModel, ExpenseTaxTotalModel, VatPurchaseKindModel } from 'zibri-contract';

import { type ExpenseItem } from './expense-item.model';
import { ExpenseTaxTotalUtilities } from './expense-tax-total.utilities';
import { type Expense } from './expense.entity';

/**
 * The VAT the company owes itself for a rate.
 */
type OwedTax = {
    /**
     * The rate in percent.
     */
    rate: number,
    /**
     * The VAT, in minor units.
     */
    tax: number
};

/**
 * An amount that is VAT itself, which the company deducts, like import VAT.
 */
type DeductedTax = {
    /**
     * What it is called.
     */
    name: string,
    /**
     * The amount, in minor units.
     */
    tax: number
};

/**
 * The items of a VAT rate that have the same reason.
 */
type ReasonAmount = Pick<ExpenseTaxTotalModel, 'rate'> & {
    /**
     * The reason, undefined where none is given.
     */
    choice: VatReasonChoice | undefined,
    /**
     * What they add up to before tax, in minor units.
     */
    net: number
};

/**
 * The items of an expense with their reasons.
 */
type ItemReasons = Pick<Expense, 'items' | 'vatReason'>;

/**
 * What the items of an Expense are for the VAT, like why they state none. Each has its reason, which the form fills in with the
 * one the user chose for the item of the same VAT rate above it, or for another, and else with the one it proposes, until they
 * choose one for the item itself.
 */
export abstract class ExpenseVatReasonUtilities {
    /**
     * Resolves the VAT rates of the items, each of which the api may ask about.
     * @param expense - The values of the form.
     * @returns The rates in percent, each once.
     */
    static resolveRates({ items }: Partial<Expense>): number[] {
        return [...new Set((items ?? []).flatMap(({ rate }) => rate ?? []))];
    }

    /**
     * Whether an item needs a reason. One with VAT needs none while the country of the supplier isn't known, as it may be one of
     * the country of the books.
     * @param item - The item.
     * @param vatReason - What the reasons depend on, with the questions of the api.
     * @returns Whether it does.
     */
    static isAsked({ rate }: Partial<ExpenseItem>, vatReason: VatReason | undefined): boolean {
        const question: VatReasonQuestion | undefined = VatReasonUtilities.findQuestion(vatReason, rate);
        return question?.isAsked === true && (question.kinds.length > 0 || rate === 0);
    }

    /**
     * Resolves what changes with what the reasons depend on: the supplier is based in the country the user chose for them, and
     * the items have reasons the api offers for it.
     * @param expense - The values of the form.
     * @returns The values that change.
     */
    static resolveChange({ items, vatReason, supplier }: Partial<Expense>): Partial<Expense> {
        const isCountryChosen: boolean = vatReason?.isCountryChosen === true && vatReason.countryId !== supplier?.countryId;
        return {
            ...supplier != undefined && isCountryChosen ? { supplier: { ...supplier, countryId: vatReason?.countryId } } : {},
            ...items == undefined ? {} : this.resolveReasons(items, vatReason)
        };
    }

    /**
     * Resolves the reasons of the items: one the user chose stays while the api offers it, and the others follow it. The
     * reason the form proposes for a VAT rate is for those of an expense without any the user chose for it.
     * @param items - The items.
     * @param vatReason - What the reasons depend on, with those it proposes.
     * @returns The items, and the reason without the proposals no item has anymore.
     */
    static resolveReasons(items: ExpenseItem[], vatReason: VatReason | undefined): ItemReasons {
        const chosen: (string | undefined)[] = items.map(item => this.findChosen(item, vatReason));
        const findFirst: (rate: number) => string | undefined = rate => chosen.find((code, index) => code != undefined && items[index]?.rate === rate);
        const above: Map<number, string> = new Map();
        const resolved: ExpenseItem[] = items.map((item, index) => {
            const { rate }: ExpenseItem = item;
            const own: string | undefined = chosen[index];
            // while the rate is typed
            if (rate == undefined) {
                return item;
            }
            if (own != undefined) {
                above.set(rate, own);
            }
            const proposed: VatReasonChoice | undefined = VatReasonUtilities.findQuestion(vatReason, rate)?.proposed;
            const reason: string | undefined = above.get(rate)
                ?? findFirst(rate)
                ?? (proposed == undefined ? undefined : VatReasonUtilities.resolveCode(proposed));
            return { ...item, vatReason: reason, knownReason: reason, knownRate: rate, isReasonChosen: own != undefined };
        });
        const isAnswered: (question: VatReasonQuestion) => boolean = ({ rate, proposedBy }) => proposedBy != undefined && findFirst(rate) != undefined;
        return {
            items: resolved,
            ...vatReason?.questions?.some(question => isAnswered(question)) === true
                ? {
                    vatReason: {
                        ...vatReason,
                        questions: vatReason.questions.map(question => isAnswered(question) ? { ...question, proposedBy: undefined } : question)
                    }
                }
                : {}
        };
    }

    /**
     * Finds the reason of an expense the api answers, or proposes for an e-invoice.
     * @param items - Its items, or its totals where it states none.
     * @returns The reason of its first item with one, or undefined for none.
     */
    static findReason(items: Pick<ExpenseItemModel, 'vatKind' | 'owedRate'>[]): VatReasonChoice | undefined {
        return items.flatMap(item => this.toChoice(item) ?? [])[0];
    }

    /**
     * Finds the answer of the api the reason of an item names, with what it means.
     * @param item - The item.
     * @param vatReason - What the reasons depend on, with the answers of the api.
     * @returns The answer, or undefined for an item without a reason, and until the answers loaded.
     */
    static findKind(item: Partial<ExpenseItem>, vatReason: VatReason | undefined): VatPurchaseKindModel | undefined {
        const vatKind: string | undefined = VatReasonUtilities.findChoice(item.vatReason)?.vatKind;
        return VatReasonUtilities.findQuestion(vatReason, item.rate)?.kinds.find(({ name }) => name === vatKind);
    }

    /**
     * Resolves the reason of an item the api answers as the form takes it.
     * @param item - The item.
     * @returns The reason, nothing for none.
     */
    static fromModel(item: Pick<ExpenseItemModel, 'vatKind' | 'owedRate'>): Pick<ExpenseItem, 'vatReason'> {
        const choice: VatReasonChoice | undefined = this.toChoice(item);
        return choice == undefined ? {} : { vatReason: VatReasonUtilities.resolveCode(choice) };
    }

    /**
     * Resolves the reason of an item as the api takes it.
     * @param item - The item.
     * @returns The reason, nothing for an item that needs none.
     */
    static toModel(item: ExpenseItem): Pick<ExpenseItemModel, 'vatKind' | 'owedRate'> {
        return this.toChoiceModel(VatReasonUtilities.findChoice(item.vatReason));
    }

    /**
     * Resolves the amounts of each VAT rate as the api takes them, once for each reason.
     * @param expense - The values of the form.
     * @param fractionDigits - The decimals of the currency.
     * @returns The amounts for the api.
     */
    static toTotals(expense: Partial<Expense>, fractionDigits: number): ExpenseTaxTotalModel[] {
        const amounts: ReasonAmount[] = this.resolveAmounts(expense, fractionDigits);
        return (expense.totals ?? []).flatMap(total => {
            const own: ReasonAmount[] = amounts.filter(({ rate }) => rate === total.rate);
            const taxes: number[] = this.resolveTaxes(
                own,
                BookkeepingAmountUtilities.resolveMinorUnits(ExpenseTaxTotalUtilities.resolveTax(total, fractionDigits), fractionDigits)
            );
            return own.map(({ rate, choice, net }, index) => ({
                rate,
                net: BookkeepingAmountUtilities.resolveDecimal(net, fractionDigits),
                tax: BookkeepingAmountUtilities.resolveDecimal(taxes[index] ?? 0, fractionDigits),
                ...this.toChoiceModel(choice)
            }));
        });
    }

    /**
     * Resolves the VAT the company owes itself for the items.
     * @param expense - The values of the form.
     * @param fractionDigits - The decimals of the currency.
     * @returns The VAT of each rate, in minor units.
     */
    static resolveOwedTaxes(expense: Partial<Expense>, fractionDigits: number): OwedTax[] {
        const taxes: Map<number, number> = new Map();
        for (const { choice, net } of this.resolveAmounts(expense, fractionDigits)) {
            const rate: number | undefined = choice?.owedRate;
            // nothing is owed of 0 %, like for solar panels from another country
            if (rate != undefined && rate > 0) {
                taxes.set(rate, (taxes.get(rate) ?? 0) + ExpenseTaxTotalUtilities.calculateTax(net, rate));
            }
        }
        return [...taxes].map(([rate, tax]) => ({ rate, tax }));
    }

    /**
     * Resolves the items that are VAT themselves, which the company deducts and doesn't post as a cost.
     * @param expense - The values of the form.
     * @param fractionDigits - The decimals of the currency.
     * @returns What they add up to of each kind.
     */
    static resolveDeductedTaxes(expense: Partial<Expense>, fractionDigits: number): DeductedTax[] {
        return this.resolveAmounts(expense, fractionDigits).flatMap(({ rate, choice, net }) => {
            const kind: VatPurchaseKindModel | undefined = VatReasonUtilities.findQuestion(expense.vatReason, rate)?.kinds
                .find(({ name }) => name === choice?.vatKind);
            return kind?.isTax === true ? [{ name: kind.displayName, tax: net }] : [];
        });
    }

    private static resolveAmounts({ items }: Partial<Expense>, fractionDigits: number): ReasonAmount[] {
        const amounts: Map<string, ReasonAmount> = new Map();
        for (const { rate, net, vatReason } of items ?? []) {
            if (rate == undefined) {
                continue;
            }
            const key: string = `${rate} ${vatReason ?? ''}`;
            const amount: number = BookkeepingAmountUtilities.resolveMinorUnits(net ?? 0, fractionDigits);
            amounts.set(key, {
                rate,
                choice: VatReasonUtilities.findChoice(vatReason),
                net: (amounts.get(key)?.net ?? 0) + amount
            });
        }
        return [...amounts.values()];
    }

    // shares the VAT the document states for a rate among its amounts: each has the one worked out, and what the document states
    // otherwise by its size, so that none is further off than the whole
    private static resolveTaxes(amounts: ReasonAmount[], stated: number): number[] {
        const taxes: number[] = amounts.map(({ net, rate }) => ExpenseTaxTotalUtilities.calculateTax(net, rate));
        const difference: number = stated - taxes.reduce((sum, tax) => sum + tax, 0);
        // the last one takes what is left where they are all 0
        const sizes: number[] = amounts.map(({ net }) => Math.abs(net));
        const size: number = sizes.reduce((sum, own) => sum + own, 0);
        let sizeBefore: number = 0;
        let shared: number = 0;
        return taxes.map((tax, index) => {
            sizeBefore += sizes[index] ?? 0;
            const sharedAfter: number = index === taxes.length - 1 ? difference : Math.round(size === 0 ? 0 : difference * sizeBefore / size);
            const share: number = sharedAfter - shared;
            shared = sharedAfter;
            return tax + share;
        });
    }

    // the reason the user chose for the item, while the api offers it for its VAT rate. An expense that was saved with one keeps it
    // while the answers load, unlike after choosing another country, which starts without a reason.
    private static findChosen(item: ExpenseItem, vatReason: VatReason | undefined): string | undefined {
        const { rate, vatReason: code, knownReason, knownRate, isReasonChosen }: ExpenseItem = item;
        const choice: VatReasonChoice | undefined = VatReasonUtilities.findChoice(code);
        const isChosen: boolean = code === knownReason ? isReasonChosen === true : true;
        // one of another rate may mean something else
        if (choice == undefined || !isChosen || (knownRate != undefined && knownRate !== rate)) {
            return undefined;
        }
        const question: VatReasonQuestion | undefined = VatReasonUtilities.findQuestion(vatReason, rate);
        const isOffered: boolean = question == undefined ? vatReason?.vatKind != undefined : VatReasonUtilities.isOffered(choice, question.kinds);
        return isOffered ? code : undefined;
    }

    private static toChoice({ vatKind, owedRate }: Pick<ExpenseItemModel, 'vatKind' | 'owedRate'>): VatReasonChoice | undefined {
        return vatKind == undefined ? undefined : { vatKind, ...owedRate == undefined ? {} : { owedRate } };
    }

    private static toChoiceModel(choice: VatReasonChoice | undefined): Pick<ExpenseItemModel, 'vatKind' | 'owedRate'> {
        // eslint-disable-next-line unicorn/no-null -- the api takes null for a kind without VAT the company owes
        return choice == undefined ? {} : { vatKind: choice.vatKind, owedRate: choice.owedRate ?? null };
    }
}