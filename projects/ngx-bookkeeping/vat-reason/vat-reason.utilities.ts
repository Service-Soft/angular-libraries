import { BookkeepingCountryUtilities } from '@service-soft/ngx-bookkeeping/api';
import { StringOption } from '@service-soft/ngx-entity/entity';
import { ExpenseModel, ExpenseSupplierModel, VatPurchaseKindModel } from 'zibri-contract';

import { VatReasonChoice } from './vat-reason-choice.model';
import { VatReasonFormats } from './vat-reason-formats.model';
import { VatReasonQuestion } from './vat-reason-question.model';
import { VatReason } from './vat-reason.model';

/**
 * What the amounts of an expense are for the VAT: the choices as the options of a select, and what is known already.
 */
export abstract class VatReasonUtilities {
    /**
     * Finds the country a supplier is based in.
     * @param supplier - The supplier, as far as it is known.
     * @returns The code of the country it names, else of the one its VAT ID starts with, or undefined.
     */
    static findCountryId(supplier: Partial<ExpenseSupplierModel> | undefined): string | undefined {
        return supplier?.countryId ?? BookkeepingCountryUtilities.findIdOfVatId(supplier?.vatId);
    }

    /**
     * Finds what the api asks about the amounts of a VAT rate.
     * @param reason - The reason, with the questions.
     * @param rate - The rate in percent.
     * @returns The question, undefined until it loaded.
     */
    static findQuestion(reason: VatReason | undefined, rate: number | undefined): VatReasonQuestion | undefined {
        return reason?.questions?.find(question => question.rate === rate);
    }

    /**
     * Whether two values are the same reason, by what is saved of them.
     * @param a - The one.
     * @param b - The other.
     * @returns Whether they are.
     */
    static isSame(a: unknown, b: unknown): boolean {
        const [one, other]: VatReason[] = [a, b].map(value => typeof value === 'object' && value != undefined ? value : {});
        return one?.vatKind === other?.vatKind
            && one?.owedRate === other?.owedRate
            // a country the supplier says already is none the user changed
            && (one?.isCountryChosen === true ? one.countryId : undefined) === (other?.isCountryChosen === true ? other.countryId : undefined);
    }

    /**
     * Resolves a choice as the value of an option.
     * @param choice - The choice.
     * @returns The value, which findChoice reads.
     */
    static resolveCode({ vatKind, owedRate }: VatReasonChoice): string {
        return `${owedRate ?? ''}:${vatKind}`;
    }

    /**
     * Finds the choice of a value of resolveCode.
     * @param code - The value.
     * @returns The choice, or undefined for no value.
     */
    static findChoice(code: string | undefined): VatReasonChoice | undefined {
        const [, rate, vatKind]: (string | undefined)[] = /^([^:]*):(.+)$/s.exec(code ?? '') ?? [];
        if (vatKind == undefined) {
            return undefined;
        }
        return rate == undefined || rate === '' ? { vatKind } : { vatKind, owedRate: Number(rate) };
    }

    /**
     * Resolves the answers of the api as the options of a select, one for each VAT rate the company may owe, with what they
     * mean. The first rate of an answer is the usual one, so that any other says when it applies.
     * @param kinds - The answers, undefined until they loaded.
     * @param formats - Formats the texts of an answer with a rate that is owed.
     * @returns The options, whose values are those of resolveCode.
     */
    static resolveOptions(kinds: VatPurchaseKindModel[] | undefined, formats: VatReasonFormats): StringOption[] {
        return (kinds ?? []).flatMap(({ name, displayName, description, owedRates: [usual, ...others] }) => usual != undefined
            ? [usual, ...others].map(owedRate => ({
                label: formats.formatOwed(displayName, owedRate),
                description: owedRate === usual ? description : `${formats.formatOtherRate(owedRate, usual)} ${description}`,
                value: this.resolveCode({ vatKind: name, owedRate })
            }))
            : [{ label: displayName, description, value: this.resolveCode({ vatKind: name }) }]);
    }

    /**
     * Whether the answers offer a choice.
     * @param choice - The choice.
     * @param kinds - The answers.
     * @returns Whether they do.
     */
    static isOffered({ vatKind, owedRate }: Partial<VatReasonChoice>, kinds: VatPurchaseKindModel[]): boolean {
        const kind: VatPurchaseKindModel | undefined = kinds.find(({ name }) => name === vatKind);
        return kind != undefined && (kind.owedRates.length ? owedRate != undefined && kind.owedRates.includes(owedRate) : owedRate == undefined);
    }

    /**
     * Finds the answer the latest expense of a supplier with one gave, as the next one is usually for the same.
     * @param expenses - The expenses of the supplier, the latest first.
     * @param countryId - The country the supplier is based in, as the answers depend on it.
     * @param rate - The VAT rate of the amounts, as the answers depend on it as well.
     * @returns The answer with the number of its document, or undefined for none.
     */
    static findLast(
        expenses: ExpenseModel[],
        countryId: string,
        rate: number
    ): Required<Pick<VatReasonQuestion, 'proposed' | 'proposedBy'>> | undefined {
        for (const { totals, supplier, documentNumber } of expenses) {
            const { vatKind, owedRate } = totals.find(total => total.rate === rate && total.vatKind != undefined) ?? {};
            if (vatKind != undefined && this.findCountryId(supplier) === countryId) {
                return { proposed: { vatKind, ...owedRate == undefined ? {} : { owedRate } }, proposedBy: documentNumber };
            }
        }
        return undefined;
    }
}