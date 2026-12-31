import { BookkeepingVatMethodModel, VatMethod } from 'zibri-contract';

/**
 * Which VAT method of the books applies on a day, and by which the VAT of a sale is worked out. The days are those of the
 * books, at midnight UTC.
 */
export abstract class BookkeepingVatMethodUtilities {
    /**
     * Finds the first method of the books.
     * @param methods - The methods, in any order.
     * @returns The method, undefined for books without any.
     */
    static findFirst(methods: BookkeepingVatMethodModel[]): BookkeepingVatMethodModel | undefined {
        return methods.find(({ validFrom }) => methods.every(other => validFrom <= other.validFrom));
    }

    /**
     * Finds the method that applies on a day.
     * @param methods - The methods, in any order.
     * @param day - The day.
     * @returns The method, undefined for a day before the first one.
     */
    static findApplying(methods: BookkeepingVatMethodModel[], day: Date): BookkeepingVatMethodModel | undefined {
        return this.findFirst(methods.filter(method => {
            return method.validFrom <= day && !methods.some(other => other.validFrom <= day && other.validFrom > method.validFrom);
        }));
    }

    /**
     * Whether the company charges no VAT on what is done on a day, and deducts none.
     * @param methods - The methods, in any order.
     * @param performedOn - The day the work was done.
     * @returns Whether it doesn't, by what applied before the first method for a day before it.
     */
    static isVatFree(methods: BookkeepingVatMethodModel[], performedOn: Date): boolean {
        const applying: BookkeepingVatMethodModel | undefined = this.findApplying(methods, performedOn);
        return (applying == undefined ? this.findFirst(methods)?.before : applying.method) === VatMethod.NO_VAT;
    }

    /**
     * Whether the company started to charge VAT at some time, after one without.
     * @param methods - The methods, in any order.
     * @returns Whether it did.
     */
    static hasStartedCharging(methods: BookkeepingVatMethodModel[]): boolean {
        const first: BookkeepingVatMethodModel | undefined = this.findFirst(methods);
        const freeSince: Date[] = methods.filter(({ method }) => method === VatMethod.NO_VAT).map(({ validFrom }) => validFrom);
        return methods.some(({ method, validFrom }) => {
            return method !== VatMethod.NO_VAT && (first?.before === VatMethod.NO_VAT || freeSince.some(day => day < validFrom));
        });
    }

    /**
     * Resolves the method the VAT of a sale is worked out by: that of the day its work was done, however much later it is
     * billed or paid.
     * @param methods - The methods, in any order.
     * @param performedOn - The day the work was done.
     * @returns The method. For a day without VAT the next one with it, or else the one before, which what was paid in advance
     * is taxed by. By invoices for books without any.
     */
    static resolveMethodOfWork(methods: BookkeepingVatMethodModel[], performedOn: Date): VatMethod {
        const charging: BookkeepingVatMethodModel[] = methods.filter(({ method }) => method !== VatMethod.NO_VAT);
        const next: BookkeepingVatMethodModel | undefined = this.findFirst(charging.filter(({ validFrom }) => validFrom > performedOn));
        if (this.isVatFree(methods, performedOn)) {
            // a payment made the company charge VAT, which is owed once what it did before is paid
            return next?.untaxedPaymentIds == undefined
                ? next?.method ?? this.findApplying(charging, performedOn)?.method ?? VatMethod.INVOICED
                : VatMethod.RECEIVED;
        }
        return this.findApplying(methods, performedOn)?.method
            ?? this.findFirst(methods)?.before
            ?? next?.method
            ?? VatMethod.INVOICED;
    }

    /**
     * Whether VAT may wait for customers to pay, as some of the work was done while it was owed by payments.
     * @param methods - The methods, in any order.
     * @param day - The day until which the work was done.
     * @returns Whether it may.
     */
    static isWaitingPossible(methods: BookkeepingVatMethodModel[], day: Date): boolean {
        return this.findFirst(methods)?.before === VatMethod.RECEIVED
            || methods.some(({ untaxedPaymentIds }) => untaxedPaymentIds != undefined)
            || methods.some(({ method, validFrom }) => method === VatMethod.RECEIVED && validFrom <= day);
    }
}
