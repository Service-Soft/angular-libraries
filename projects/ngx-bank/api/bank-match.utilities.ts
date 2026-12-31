import { BankMatchModel, BankTransactionModel, ExpenseModel } from 'zibri-contract';

import { BankAmountUtilities } from './bank-amount.utilities';
import { BankMatchConversion } from './bank-match-conversion.model';
import { BankMatchPayment } from './bank-match-payment.model';

// how far a payment may be from an expense at the rate it was recorded at to be taken as paying it in full: what the bank adds
// for the conversion, and how the rate moved since.
const MAX_CONVERSION_DIFFERENCE: number = 0.05;

/**
 * The matches of transactions: what of a transaction its matches leave open, and what it pays of an expense in another
 * currency.
 */
export abstract class BankMatchUtilities {
    /**
     * Resolves what of a transaction its matches leave open: its amount without its sign, less what each match matched.
     * A reversal matches a negative amount, so what it reversed is open again.
     * @param transaction - The transaction.
     * @param matches - Its matches, reversals included.
     * @returns The decimal string of what is open, in the decimals of its currency, like '50.00'.
     */
    static resolveOpenAmount(transaction: BankTransactionModel, matches: BankMatchModel[]): string {
        const fractionDigits: number = BankAmountUtilities.resolveFractionDigits(transaction.currency);
        const matched: number = matches
            .filter(match => match.transactionId === transaction.id)
            .reduce((sum, match) => sum + BankAmountUtilities.resolveMinorUnits(match.amount, fractionDigits), 0);
        const amount: number = BankAmountUtilities.resolveMinorUnits(BankAmountUtilities.getAbsolute(transaction.amount), fractionDigits);
        return BankAmountUtilities.resolveDecimal(amount - matched, fractionDigits);
    }

    /**
     * Resolves what a payment pays of an expense in another currency: what the bank says was paid, or the whole expense
     * where the payment is about that at the rate it was recorded at.
     * @param payment - The payment.
     * @param expense - The expense.
     * @returns The currency of the expense, its rate, and the amount as far as it is known, or undefined for an expense in
     * the currency of the payment.
     */
    static resolveConversion(payment: BankMatchPayment, expense: ExpenseModel): BankMatchConversion | undefined {
        const { currency } = expense;
        if (currency === payment.currency) {
            return undefined;
        }
        const fractionDigits: number = BankAmountUtilities.resolveFractionDigits(currency);
        const total: number = Math.abs(expense.totals.reduce((sum, { net, tax }) => {
            return sum + BankAmountUtilities.resolveMinorUnits(net, fractionDigits) + BankAmountUtilities.resolveMinorUnits(tax, fractionDigits);
        }, 0));
        const rate: string | undefined = expense.exchange?.rate;
        const amount: number | undefined = this.resolvePaid(payment, currency, total, rate);
        return { currency, rate, amount: amount == undefined ? undefined : BankAmountUtilities.resolveDecimal(amount, fractionDigits) };
    }

    // in minor units of the currency of the expense, undefined where only the user knows it.
    private static resolvePaid(payment: BankMatchPayment, currency: string, total: number, rate: string | undefined): number | undefined {
        const fractionDigits: number = BankAmountUtilities.resolveFractionDigits(currency);
        if (payment.instructedAmount != undefined && payment.instructedCurrency === currency) {
            const instructed: number = BankAmountUtilities.resolveMinorUnits(payment.instructedAmount, fractionDigits);
            // more than the expense pays something else as well
            return instructed <= total ? instructed : undefined;
        }
        if (rate == undefined) {
            return undefined;
        }
        const converted: number = BankAmountUtilities.resolveMinorUnits(Number(payment.amount) * Number(rate), fractionDigits);
        return Math.abs(converted - total) <= total * MAX_CONVERSION_DIFFERENCE ? total : undefined;
    }
}