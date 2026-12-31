import { StringOption } from '@service-soft/ngx-entity/entity';
import { VatCase, VatPurchaseAccountDetailsModel, VatPurchaseAccountKindModel } from 'zibri-contract';

/**
 * What was bought from a supplier who bills no VAT: VAT the company owes itself instead, its input tax, and import VAT, by
 * the accounts the posting rules name for them.
 */
export abstract class JournalEntryVatPurchaseUtilities {
    /**
     * Whether something an entry means for the VAT is of what was bought from a supplier who bills no VAT.
     * @param recordCase - What it means, a BookkeepingVatRecordCase, or undefined while it is open.
     * @returns Whether it is.
     */
    static isPurchase(recordCase: string | undefined): boolean {
        return recordCase === 'BUYER_VAT' || recordCase === 'BUYER_INPUT_TAX';
    }

    /**
     * Whether the VAT of what was bought has no rate, like import VAT.
     * @param accounts - The accounts of the books.
     * @param kind - What was bought, or undefined while it is open.
     * @returns Whether it has none.
     */
    static isWithoutRate(accounts: VatPurchaseAccountDetailsModel[], kind: string | undefined): boolean {
        const held: VatPurchaseAccountDetailsModel[] = accounts.filter(({ kinds }) => kinds.some(({ name }) => name === kind));
        return held.length > 0 && held.every(({ rate }) => rate == undefined);
    }

    /**
     * Resolves what may have been bought.
     * @param accounts - The accounts of the books.
     * @param recordCase - Whether VAT is owed, `BUYER_VAT`, or deducted, `BUYER_INPUT_TAX`.
     * @returns The kinds, each once.
     */
    static resolveKinds(accounts: VatPurchaseAccountDetailsModel[], recordCase: string | undefined): VatPurchaseAccountKindModel[] {
        const held: VatCase = recordCase === 'BUYER_VAT' ? VatCase.TAXED : VatCase.INPUT_TAX;
        const kinds: VatPurchaseAccountKindModel[] = accounts.filter(account => account.case === held).flatMap(account => account.kinds);
        return [...new Map(kinds.map(kind => [kind.name, kind])).values()];
    }

    /**
     * Finds what was bought by its name.
     * @param accounts - The accounts of the books.
     * @param name - The name, or undefined while it is open.
     * @returns The kind, or undefined for one no account is for.
     */
    static findKind(accounts: VatPurchaseAccountDetailsModel[], name: string | undefined): VatPurchaseAccountKindModel | undefined {
        return accounts.flatMap(({ kinds }) => kinds).find(kind => kind.name === name);
    }

    /**
     * Resolves the options of a select of what was bought, each with when its VAT counts.
     * @param kinds - What may have been bought.
     * @returns The options.
     */
    static resolveOptions(kinds: VatPurchaseAccountKindModel[]): StringOption[] {
        return kinds.map(({ name, displayName, dayDescription }) => ({ value: name, label: displayName, description: dayDescription }));
    }
}