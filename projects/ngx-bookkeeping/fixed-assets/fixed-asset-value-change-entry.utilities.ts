import { BookkeepingAmountUtilities, BookkeepingService, JournalEntryOptionUtilities } from '@service-soft/ngx-bookkeeping/api';
import { FixedAssetValueChangeKind, JournalEntryDetailsModel } from 'zibri-contract';

import { type FixedAssetValueChange } from './fixed-asset-value-change.model';

// what the api posts by itself, like the depreciation, an expense or a bank transaction, which is never the write-down or
// the write-up of an asset, and which it refuses as one.
const AUTOMATIC_SOURCE_TYPE: RegExp = /^(?:bookkeeping|invoicing|bank)\./;

/**
 * The journal entries that may have posted a write-down or a write-up of a fixed asset already, like one written by hand.
 */
export abstract class FixedAssetValueChangeEntryUtilities {
    /**
     * Resolves the entries on the account of the asset from the day it was acquired that write it down or up: those nobody
     * reversed, which are no reversal and which the api didn't post by itself.
     * @param change - The values of the form.
     * @param service - The service of the books.
     * @returns The entries, the latest first.
     */
    static async resolveEntries(change: Partial<FixedAssetValueChange>, service: BookkeepingService): Promise<JournalEntryDetailsModel[]> {
        if (change.accountId == undefined) {
            return [];
        }
        const entries: JournalEntryDetailsModel[] = await JournalEntryOptionUtilities.resolveEntries(
            service,
            { accountId: change.accountId, from: change.acquisitionDay, order: 'DESC' }
        );
        return entries.filter(details => details.reversedByEntryId == undefined
            && details.entry.reversesEntryId == undefined
            && (details.entry.sourceType == undefined || !AUTOMATIC_SOURCE_TYPE.test(details.entry.sourceType))
            && this.resolveAmount(details, change) > 0);
    }

    /**
     * Resolves by how much an entry writes the assets of the account of the asset down or up.
     * @param details - The entry.
     * @param change - The values of the form.
     * @returns The amount, below 0 for an entry the other way round.
     */
    static resolveAmount(details: JournalEntryDetailsModel, change: Partial<FixedAssetValueChange>): number {
        const fractionDigits: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(change.currency);
        let minorUnits: number = 0;
        for (const line of details.lines.filter(candidate => candidate.accountId === change.accountId)) {
            minorUnits += BookkeepingAmountUtilities.resolveMinorUnits(Number(line.debit ?? 0), fractionDigits)
                - BookkeepingAmountUtilities.resolveMinorUnits(Number(line.credit ?? 0), fractionDigits);
        }
        const amount: number = Number(BookkeepingAmountUtilities.resolveDecimal(Math.abs(minorUnits), fractionDigits));
        const isDebit: boolean = minorUnits > 0;
        return isDebit === (change.kind === FixedAssetValueChangeKind.WRITE_UP) ? amount : -amount;
    }
}