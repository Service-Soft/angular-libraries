import { PostingRulesModel, VatCase, VatPurchaseAccountDetailsModel } from 'zibri-contract';

import { JournalEntryVatAccountRole } from './journal-entry-vat-account-role.model';
import { JournalEntryVatAccount } from './journal-entry-vat-account.model';
import { JournalEntryVatLineUtilities } from './journal-entry-vat-line.utilities';
import { JournalEntryVatPurchaseUtilities } from './journal-entry-vat-purchase.utilities';
import { type JournalEntryVatRecord } from './journal-entry-vat-record.model';

/**
 * The accounts a VAT record of an entry chooses from, and which of them fit what it says.
 */
export abstract class JournalEntryVatAccountUtilities {
    /**
     * Resolves the accounts that hold VAT.
     * @param rules - The posting rules, with the VAT accounts of every day.
     * @param rulesOfDay - The posting rules of the day of the entry, or undefined for one that is posted, whose VAT may wait
     * on any account, as it stays where it was booked.
     * @param purchaseAccounts - The accounts of VAT the company owes itself, of its input tax and of import VAT.
     * @returns The accounts.
     */
    static resolveAccounts(
        rules: PostingRulesModel,
        rulesOfDay: PostingRulesModel | undefined,
        purchaseAccounts: VatPurchaseAccountDetailsModel[]
    ): JournalEntryVatAccount[] {
        const hasWaitingAccount: (role: JournalEntryVatAccountRole) => boolean = ({ case: held, rate }) => {
            const waiting: PostingRulesModel['outputTaxNotDueAccounts'] = held === VatCase.TAXED
                ? rulesOfDay?.outputTaxNotDueAccounts
                : rulesOfDay?.inputTaxNotDueAccounts;
            return waiting?.some(rule => rule.rate === rate) === true;
        };
        return [...JournalEntryVatLineUtilities.resolveRoles(rules, purchaseAccounts)].flatMap(([accountId, roles]) => {
            return roles.map(role => ({ ...role, accountId, mayWait: !role.due || !hasWaitingAccount(role) }));
        });
    }

    /**
     * Resolves the ids of the accounts that fit what a record says. What it leaves open fits every account.
     * @param record - The record.
     * @param accounts - The accounts that hold VAT.
     * @returns The ids, each once.
     */
    static resolveFittingIds(record: Partial<JournalEntryVatRecord>, accounts: JournalEntryVatAccount[]): string[] {
        return [...new Set(accounts.filter(account => this.isFitting(record, account)).map(({ accountId }) => accountId))];
    }

    private static isFitting({ case: recordCase, kind, rate, tax = 0, due }: Partial<JournalEntryVatRecord>, account: JournalEntryVatAccount): boolean {
        // what moves VAT may move it from and to any of them
        if (recordCase === undefined || recordCase === VatCase.TRANSFER) {
            return true;
        }
        const isOfRate: boolean = account.rate == undefined || rate == undefined || account.rate === rate;
        if (JournalEntryVatPurchaseUtilities.isPurchase(recordCase)) {
            return account.case === (recordCase === 'BUYER_VAT' ? VatCase.TAXED : VatCase.INPUT_TAX)
                && account.kinds != undefined
                && (kind == undefined || account.kinds.some(({ name }) => name === kind))
                && isOfRate;
        }
        if (account.case !== recordCase || account.kinds != undefined || !isOfRate) {
            return false;
        }
        switch (due) {
            case 'DAY': {
                return account.due;
            }
            case 'PAYMENT': {
                // VAT taken back is taken off the account it was booked on
                return account.mayWait || tax < 0;
            }
            default: {
                return true;
            }
        }
    }
}
