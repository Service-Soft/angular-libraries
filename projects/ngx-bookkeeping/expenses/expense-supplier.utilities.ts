import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCountryUtilities, BookkeepingSupplierOption } from '@service-soft/ngx-bookkeeping/api';
import { VatReasonUtilities } from '@service-soft/ngx-bookkeeping/vat-reason';
import { ExpenseSupplierModel } from 'zibri-contract';

import { type ExpenseSupplier } from './expense-supplier.entity';
import { type Expense } from './expense.entity';

/**
 * How the form of an Expense asks for its supplier: as one of the suppliers of the app, or typed in for an app without
 * any. Its conditions run in the injection context of the form.
 */
export abstract class ExpenseSupplierUtilities {
    /**
     * Whether the supplier is one of the app, chosen in the form or known already, like on the page of the supplier.
     * @param expense - The values of the form.
     * @returns Whether it is.
     */
    static isOfApp(expense: Partial<Expense>): boolean {
        return expense.isSupplierFixed === true || inject(BOOKKEEPING_CONFIG).resolveSuppliers != undefined;
    }

    /**
     * Whether the form asks if the document names the supplier differently: once one of the app is chosen, and not for an
     * expense that is recorded.
     * @param expense - The values of the form.
     * @returns Whether it does.
     */
    static isDifferenceAsked(expense: Partial<Expense>): boolean {
        return this.isOfApp(expense) && expense.recordedAt == undefined && this.normalize(expense.supplier?.name) !== '';
    }

    /**
     * Whether the user types what the document states of the supplier.
     * @param expense - The values of the form.
     * @returns Whether they do.
     */
    static isTyped(expense: Partial<Expense>): boolean {
        return !this.isOfApp(expense) || (this.isDifferenceAsked(expense) && expense.supplierDiffers === true);
    }

    /**
     * Resolves what choosing a supplier of the app changes: the expense is of it, and names it as its e-invoice does, or
     * as the app without one.
     * @param expense - The values of the form.
     * @returns The values that change.
     */
    static resolveChange(expense: Partial<Expense>): Partial<Expense> {
        const { chosenSupplier, invoiceSeller } = expense;
        if (chosenSupplier == undefined) {
            return { supplierId: undefined, supplier: undefined, supplierDiffers: undefined, vatReason: undefined };
        }
        const issuer: ExpenseSupplierModel = invoiceSeller != undefined && this.isSame(invoiceSeller, chosenSupplier.supplier)
            ? invoiceSeller
            : chosenSupplier.supplier;
        return {
            supplierId: chosenSupplier.id,
            supplier: this.toSupplier(issuer),
            supplierDiffers: undefined,
            supplierConfirmed: undefined,
            // which depends on the supplier
            vatReason: undefined
        };
    }

    /**
     * Resolves what changes once the user says whether the document names the supplier differently: it is the one of the
     * app again when it doesn't.
     * @param expense - The values of the form.
     * @returns The values that change.
     */
    static resolveDifferenceChange(expense: Partial<Expense>): Partial<Expense> {
        const { supplierDiffers, chosenSupplier } = expense;
        return supplierDiffers === true || chosenSupplier == undefined ? {} : { supplier: this.toSupplier(chosenSupplier.supplier) };
    }

    /**
     * Resolves what changes with the values of the supplier: its country, once its VAT ID names another.
     * @param expense - The values of the form.
     * @param previous - The values before.
     * @returns The values that change.
     */
    static resolveCountryChange({ supplier }: Partial<Expense>, previous: Partial<Expense>): Partial<Expense> {
        const countryId: string | undefined = BookkeepingCountryUtilities.findIdOfNewVatId(supplier?.vatId, previous.supplier?.vatId);
        return supplier == undefined || countryId == undefined ? {} : { supplier: { ...supplier, countryId } };
    }

    /**
     * Finds the supplier of the app that issued a document.
     * @param issuer - The supplier as the document names it.
     * @param options - The suppliers of the app.
     * @returns The supplier, or undefined for none, and for several, which only the user can tell apart.
     */
    static findSame(issuer: ExpenseSupplierModel, options: BookkeepingSupplierOption[]): BookkeepingSupplierOption | undefined {
        const same: BookkeepingSupplierOption[] = options.filter(({ supplier }) => this.isSame(issuer, supplier));
        return same.length === 1 ? same[0] : undefined;
    }

    /**
     * Whether two suppliers are the same: by their VAT ids when both have one, else by their names.
     * @param a - The one.
     * @param b - The other, which may still miss values in a form.
     * @returns Whether they are.
     */
    static isSame(a: ExpenseSupplierModel, b: Partial<ExpenseSupplierModel> | undefined): boolean {
        const [vatIdOfA, vatIdOfB]: [string, string] = [this.normalize(a.vatId), this.normalize(b?.vatId)];
        return vatIdOfA !== '' && vatIdOfB !== '' ? vatIdOfA === vatIdOfB : this.normalize(a.name) === this.normalize(b?.name);
    }

    /**
     * Resolves a supplier as the form takes it, with the country of its VAT ID where it states none.
     * @param supplier - The supplier.
     * @returns The values of the form.
     */
    static toSupplier(supplier: ExpenseSupplierModel): ExpenseSupplier {
        const countryId: string | undefined = VatReasonUtilities.findCountryId(supplier);
        return {
            name: supplier.name,
            ...supplier.vatId == undefined ? {} : { vatId: supplier.vatId },
            ...supplier.address == undefined ? {} : { address: supplier.address },
            ...countryId == undefined ? {} : { countryId }
        };
    }

    // the same supplier, however it is spaced and capitalized, like a VAT id written in groups
    private static normalize(text: string | null | undefined): string {
        return (text ?? '').replaceAll(/\s/g, '').toLowerCase();
    }
}