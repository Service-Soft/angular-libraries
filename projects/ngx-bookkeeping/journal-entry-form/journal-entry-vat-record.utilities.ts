import { BookkeepingAmountUtilities, BookkeepingDayUtilities } from '@service-soft/ngx-bookkeeping/api';
import { NewVatRecordModel, PostingRulesModel, VatCase, VatPurchaseAccountDetailsModel } from 'zibri-contract';

import { JournalEntryVatBooks } from './journal-entry-vat-books.model';
import { JournalEntryVatLineUtilities } from './journal-entry-vat-line.utilities';
import { JournalEntryVatPurchaseUtilities } from './journal-entry-vat-purchase.utilities';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntryVatSaleUtilities } from './journal-entry-vat-sale.utilities';

/**
 * What an entry means for the VAT, as the api takes it.
 */
export abstract class JournalEntryVatRecordUtilities {
    /**
     * Resolves the ids of the accounts the posting rules name for VAT.
     * @param rules - The posting rules.
     * @param purchaseAccounts - The accounts of VAT the company owes itself, of its input tax and of import VAT.
     * @returns The ids.
     */
    static resolveVatAccountIds(rules: PostingRulesModel, purchaseAccounts: VatPurchaseAccountDetailsModel[]): string[] {
        return [...JournalEntryVatLineUtilities.resolveRoles(rules, purchaseAccounts).keys()];
    }

    /**
     * Resolves the records as the api takes them, each only with what its kind has.
     * @param records - The records of the form.
     * @param fractionDigits - The decimals of the currency.
     * @param books - The accounts of VAT the company owes itself, of its input tax and of import VAT, what may be sold without
     * VAT, and what a return states apart.
     * @returns The records of the api.
     * @throws An Error for a record without what it is of, which the form doesn't submit.
     */
    static resolveRecords(
        records: JournalEntryVatRecord[],
        fractionDigits: number,
        { purchaseAccounts, unchargedKinds, statedKinds }: Pick<JournalEntryVatBooks, 'purchaseAccounts' | 'unchargedKinds' | 'statedKinds'>
    ): NewVatRecordModel[] {
        const toDecimal: (amount: number | undefined) => string = amount => BookkeepingAmountUtilities.resolveDecimal(
            BookkeepingAmountUtilities.resolveMinorUnits(amount ?? 0, fractionDigits),
            fractionDigits
        );
        return records.map((record): NewVatRecordModel => {
            const details: Pick<NewVatRecordModel, 'saleKind' | 'vatNumber'> = JournalEntryVatSaleUtilities.resolveDetails(record, unchargedKinds, statedKinds);
            switch (record.case) {
                case undefined: {
                    throw new Error('A VAT record needs what it is of.');
                }
                case VatCase.TAXED:
                case VatCase.INPUT_TAX: {
                    // left over from an amount below zero the user changed since
                    const isWrittenOff: boolean = record.writtenOff === true && ((record.net ?? 0) < 0 || (record.tax ?? 0) < 0);
                    const isReceivedUntaxed: boolean = record.receivedUntaxed === true
                        && record.case === VatCase.TAXED
                        && record.rate !== 0
                        && !isWrittenOff;
                    return {
                        case: record.case,
                        ...details,
                        rate: record.rate,
                        net: toDecimal(record.net),
                        ...record.rate === 0 ? {} : { tax: toDecimal(record.tax), accountId: record.accountId },
                        ...this.resolveOwedOn(record),
                        ...isWrittenOff ? { writtenOff: true } : {},
                        ...isReceivedUntaxed ? { receivedUntaxed: true } : {}
                    };
                }
                case 'BUYER_VAT':
                case 'BUYER_INPUT_TAX': {
                    // import VAT has none, whatever the form still holds of something else
                    const isWithoutRate: boolean = JournalEntryVatPurchaseUtilities.isWithoutRate(purchaseAccounts, record.kind);
                    return {
                        case: record.case === 'BUYER_VAT' ? VatCase.TAXED : VatCase.INPUT_TAX,
                        kind: record.kind,
                        ...isWithoutRate ? {} : { rate: record.rate, net: toDecimal(record.net) },
                        ...record.rate === 0 && !isWithoutRate ? {} : { tax: toDecimal(record.tax), accountId: record.accountId },
                        ...this.resolveOwedOn(record)
                    };
                }
                case VatCase.EXEMPT: {
                    return { case: record.case, ...details, net: toDecimal(record.net), ...this.resolveOwedOn(record) };
                }
                case VatCase.UNCHARGED: {
                    return { case: record.case, kind: record.saleKind, ...details, net: toDecimal(record.net), ...this.resolveOwedOn(record) };
                }
                case VatCase.TRANSFER: {
                    return { case: record.case, tax: toDecimal(record.tax), accountId: record.accountId };
                }
                case VatCase.NO_EFFECT: {
                    return { case: record.case };
                }
            }
        });
    }

    private static resolveOwedOn({ due, owedOn }: JournalEntryVatRecord): Pick<NewVatRecordModel, 'owedOn'> {
        if (due === 'PAYMENT') {
            // eslint-disable-next-line unicorn/no-null -- the api takes null for VAT that waits, and works out an absent day
            return { owedOn: null };
        }
        return due === 'DAY' && owedOn != undefined ? { owedOn: BookkeepingDayUtilities.resolveDay(owedOn) } : {};
    }
}