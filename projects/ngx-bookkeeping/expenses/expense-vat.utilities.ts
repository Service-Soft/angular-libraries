import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingPerformanceUtilities, BookkeepingVatMethodUtilities } from '@service-soft/ngx-bookkeeping/api';
import { BookkeepingVatMethodModel } from 'zibri-contract';

import { ExpenseTaxTotalUtilities } from './expense-tax-total.utilities';
import { ExpenseVatReasonUtilities } from './expense-vat-reason.utilities';
import { type Expense } from './expense.entity';

/**
 * Whether an Expense asks for what the month of its VAT depends on: the day its document was received, as its VAT isn't deducted
 * before it, and whether what it is for was supplied all the time.
 */
export abstract class ExpenseVatUtilities {
    /**
     * Whether the form shows the day: once it is there, and where it decides the month the VAT is deducted in, for an
     * expense with VAT of books with a VAT method, whose document is of another month than today.
     * @param expense - The values of the form.
     * @returns Whether it does.
     */
    static isReceivedOnShown(expense: Partial<Expense>): boolean {
        if (expense.receivedOn != undefined) {
            return true;
        }
        const first: BookkeepingVatMethodModel | undefined = BookkeepingVatMethodUtilities.findFirst(expense.vatMethods ?? []);
        if (first == undefined || expense.documentDate == undefined || !this.hasTax(expense) || this.isBoughtWithoutVat(expense)) {
            return false;
        }
        const documentDay: Date = BookkeepingDayUtilities.resolveDay(expense.documentDate);
        const today: Date = BookkeepingDayUtilities.resolveToday();
        // a document from before the first method is of an earlier return, unless it may have come in since
        return !BookkeepingDayUtilities.isSameMonth(documentDay, today) && (documentDay >= first.validFrom || today >= first.validFrom);
    }

    /**
     * Whether the expense can't be recorded without the day. The api knows more about one with a receipt it keeps already,
     * which was there when it was uploaded, and about the time before the first VAT method.
     * @param expense - The values of the form.
     * @returns Whether it can't.
     */
    static isReceivedOnRequired(expense: Partial<Expense>): boolean {
        const first: BookkeepingVatMethodModel | undefined = BookkeepingVatMethodUtilities.findFirst(expense.vatMethods ?? []);
        const isReceiptKept: boolean = expense.receiptId != undefined && expense.receipt != undefined && !(expense.receipt instanceof File);
        return this.isReceivedOnShown({ ...expense, receivedOn: undefined })
            && !isReceiptKept
            && first != undefined
            && expense.documentDate != undefined
            && BookkeepingDayUtilities.resolveDay(expense.documentDate) >= first.validFrom;
    }

    /**
     * Whether the form asks if what the expense is for was supplied all the time: for a period longer than the months the api
     * names for the reason of one of its items.
     * @param expense - The values of the form.
     * @returns Whether it does.
     */
    static isContinuityAsked({ performanceStart, performanceEnd, items, vatReason }: Partial<Expense>): boolean {
        if (performanceStart == undefined || performanceEnd == undefined) {
            return false;
        }
        const start: Date = BookkeepingDayUtilities.resolveDay(performanceStart);
        const end: Date = BookkeepingDayUtilities.resolveDay(performanceEnd);
        return (items ?? []).some(item => {
            const months: number | null | undefined = ExpenseVatReasonUtilities.findKind(item, vatReason)?.asksContinuityAfterMonths;
            return months != undefined && end > BookkeepingDayUtilities.resolvePeriodEnd(start, months);
        });
    }

    // whether it was done while the company charged no VAT, so that none is deducted whenever the document comes in.
    private static isBoughtWithoutVat(expense: Partial<Expense>): boolean {
        const performedOn: Date | undefined = BookkeepingPerformanceUtilities.resolvePerformedOn(expense, expense.documentDate);
        return performedOn != undefined && BookkeepingVatMethodUtilities.isVatFree(expense.vatMethods ?? [], performedOn);
    }

    private static hasTax({ totals, currency }: Partial<Expense>): boolean {
        const fractionDigits: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(currency);
        return (totals ?? []).some(total => ExpenseTaxTotalUtilities.resolveTax(total, fractionDigits) !== 0);
    }
}
