import { BookkeepingVatRecordCase } from '@service-soft/ngx-bookkeeping/api';
import { StringOption } from '@service-soft/ngx-entity/entity';
import { NewVatRecordModel, VatCase, VatNumberRule, VatStatedKindModel, VatUnchargedKindModel } from 'zibri-contract';

import { type JournalEntryVatRecord } from './journal-entry-vat-record.model';

/**
 * What was sold, by the kinds the api names: something without VAT that isn't exempt, which may depend on the VAT ID of the
 * customer, and something with VAT or exempt from it that a return states apart.
 */
export abstract class JournalEntryVatSaleUtilities {
    /**
     * Resolves the options of a select of what was sold.
     * @param kinds - What may have been sold.
     * @returns The options.
     */
    static resolveOptions(kinds: Pick<VatUnchargedKindModel, 'name' | 'displayName' | 'description'>[]): StringOption[] {
        return kinds.map(({ name, displayName, description }) => ({ value: name, label: displayName, description }));
    }

    /**
     * Finds what a return states apart of what a record is of.
     * @param kinds - What the books tell apart.
     * @param recordCase - What the record is of, or undefined while it is open.
     * @returns The kinds, none for something that isn't sold with VAT or exempt from it.
     */
    static findStatedKinds(kinds: VatStatedKindModel[], recordCase: BookkeepingVatRecordCase | undefined): VatStatedKindModel[] {
        return kinds.filter(kind => kind.case === recordCase);
    }

    /**
     * Finds what the VAT ID of the customer decides for a record.
     * @param kinds - What may be sold without VAT although it isn't exempt.
     * @param record - The record.
     * @returns The rule, or undefined for something that doesn't depend on it.
     */
    static findVatNumberRule(kinds: VatUnchargedKindModel[], record: Partial<JournalEntryVatRecord>): VatNumberRule | undefined {
        return record.case === VatCase.UNCHARGED
            ? kinds.find(({ name }) => name === record.saleKind)?.vatNumberRule ?? undefined
            : undefined;
    }

    /**
     * Resolves what the api takes beside of a record of something sold, whatever the form still holds of something else.
     * @param record - The record.
     * @param unchargedKinds - What may be sold without VAT although it isn't exempt.
     * @param statedKinds - What a return states apart of what is sold with VAT or exempt from it.
     * @returns What was sold and the VAT ID of the customer, each only where the record may name it and the user said it.
     */
    static resolveDetails(
        record: JournalEntryVatRecord,
        unchargedKinds: VatUnchargedKindModel[],
        statedKinds: VatStatedKindModel[]
    ): Pick<NewVatRecordModel, 'saleKind' | 'vatNumber'> {
        const saleKind: string | undefined = this.findStatedKinds(statedKinds, record.case).find(({ name }) => name === record.statedKind)?.name;
        const vatNumber: string = this.findVatNumberRule(unchargedKinds, record) == undefined ? '' : record.vatNumber?.trim() ?? '';
        return { ...saleKind == undefined ? {} : { saleKind }, ...vatNumber === '' ? {} : { vatNumber } };
    }
}
