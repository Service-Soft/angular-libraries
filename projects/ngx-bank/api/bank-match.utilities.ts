import { BankMatchModel, BankTransactionModel } from 'zibri-contract';

import { BankAmountUtilities } from './bank-amount.utilities';

/**
 * The matches of transactions: what of a transaction its matches leave open.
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
}
