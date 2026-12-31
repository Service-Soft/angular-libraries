import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingAmountUtilities, BookkeepingService, BookkeepingVatLabels, BookkeepingVatMethodUtilities, BookkeepingVatRecordCase } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { VatCase, VatNumberRule, VatPurchaseAccountDetailsModel, VatStatedKindModel, VatUnchargedKindModel } from 'zibri-contract';

import { JournalEntryVatAccountUtilities } from './journal-entry-vat-account.utilities';
import { JournalEntryVatContext } from './journal-entry-vat-context.model';
import { JournalEntryVatDue } from './journal-entry-vat-due.type';
import { JournalEntryVatPurchaseUtilities } from './journal-entry-vat-purchase.utilities';
import { JournalEntryVatSaleUtilities } from './journal-entry-vat-sale.utilities';

/**
 * What an entry means for the VAT, as the user says it: what it is of, and only what that needs, like the rate, the
 * amount before tax, the VAT and its account of something sold. JournalEntryVatRecordUtilities fills it in from the lines
 * of the entry, and turns it into the record of the api.
 */
export class JournalEntryVatRecord {
    /**
     * What it is of, undefined until it is chosen.
     */
    @Property.string({
        displayName: () => getLabels().recordCase,
        displayStyle: 'dropdown',
        options: (record, context?: JournalEntryVatContext) => Object.entries(getLabels().recordCases)
            // what was bought is only asked in books whose posting rules name accounts for it, and what was sold without VAT
            // where the api knows what that can be
            .filter(([value]) => value === record.case || (
                (!JournalEntryVatPurchaseUtilities.isPurchase(value) || getPurchaseAccounts(context).length > 0)
                && (value !== VatCase.UNCHARGED || getUnchargedKinds(context).length > 0)
            ))
            .map(([value, label]) => ({ label, value })),
        defaultWidths: [12, 12, 12]
    })
    case?: BookkeepingVatRecordCase;

    /**
     * What was bought, for VAT the company owes itself instead of the supplier, its input tax and import VAT.
     */
    @Property.string({
        displayName: () => getLabels().purchaseKind,
        display: record => JournalEntryVatPurchaseUtilities.isPurchase(record.case),
        displayStyle: 'dropdown',
        options: (record, context?: JournalEntryVatContext) => JournalEntryVatPurchaseUtilities.resolveOptions(
            JournalEntryVatPurchaseUtilities.resolveKinds(getPurchaseAccounts(context), record.case)
        ),
        defaultWidths: [12, 12, 12]
    })
    kind?: string;

    /**
     * What was sold, for something sold without VAT that isn't exempt.
     */
    @Property.string({
        displayName: () => getLabels().saleKind,
        display: record => record.case === VatCase.UNCHARGED,
        displayStyle: 'dropdown',
        options: (_record, context?: JournalEntryVatContext) => JournalEntryVatSaleUtilities.resolveOptions(getUnchargedKinds(context)),
        defaultWidths: [12, 12, 12]
    })
    saleKind?: string;

    /**
     * What was sold with VAT or exempt from it that a return states apart, empty for anything else.
     */
    @Property.string({
        displayName: () => getLabels().saleKind,
        description: () => getLabels().statedKindHint,
        display: (record, context?: JournalEntryVatContext) => findStatedKinds(record, context).length > 0,
        displayStyle: 'dropdown',
        options: (record, context?: JournalEntryVatContext) => JournalEntryVatSaleUtilities.resolveOptions(findStatedKinds(record, context)),
        required: false,
        defaultWidths: [12, 12, 12]
    })
    statedKind?: string;

    /**
     * The VAT ID of the customer, for something sold without VAT that depends on it.
     */
    @Property.string({
        displayName: () => getLabels().customerVatNumber,
        description: (record, context?: JournalEntryVatContext) => findVatNumberRule(record, context) === VatNumberRule.CONDITION
            ? getLabels().customerVatNumberNeeded
            : getLabels().customerVatNumberOpen,
        display: (record, context?: JournalEntryVatContext) => findVatNumberRule(record, context) != undefined,
        required: (record, context?: JournalEntryVatContext) => findVatNumberRule(record, context) === VatNumberRule.CONDITION,
        defaultWidths: [12, 12, 12]
    })
    vatNumber?: string;

    /**
     * The VAT rate in percent.
     */
    @Property.number({
        displayName: () => getLabels().rate,
        display: (record, context?: JournalEntryVatContext) => hasRate(record, context),
        min: 0,
        max: 100,
        step: 0.01,
        defaultWidths: [3, 3, 12]
    })
    rate?: number;

    /**
     * The amount before tax, below zero where it is taken back.
     */
    @Property.number({
        displayName: () => getLabels().net,
        description: () => getLabels().amountHint,
        display: (record, context?: JournalEntryVatContext) => hasNet(record, context),
        step: (_record, context?: JournalEntryVatContext) => BookkeepingAmountUtilities.resolveMinorUnit(context?.currency),
        defaultWidths: [4, 4, 12]
    })
    net?: number;

    /**
     * The VAT, below zero where it is taken back.
     */
    @Property.number({
        displayName: () => getLabels().tax,
        description: () => getLabels().amountHint,
        display: (record, context?: JournalEntryVatContext) => hasTax(record, context),
        step: (_record, context?: JournalEntryVatContext) => BookkeepingAmountUtilities.resolveMinorUnit(context?.currency),
        defaultWidths: [5, 5, 12]
    })
    tax?: number;

    /**
     * The id of the account the VAT is booked on.
     */
    @Property.string({
        displayName: () => getLabels().vatAccount,
        description: (record, context?: JournalEntryVatContext) => findAccountIds(record, context)?.length === 0 ? getLabels().vatAccountMissing : '',
        display: (record, context?: JournalEntryVatContext) => hasTax(record, context),
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        loadOptions: async (record, context?: JournalEntryVatContext) => {
            const ids: string[] | undefined = findAccountIds(record, context);
            return BookkeepingAccountUtilities.resolveOptions(
                (await inject(BookkeepingService).resolveAccounts()).filter(account => ids == undefined || ids.includes(account.id)),
                record.accountId
            );
        },
        loadOptionsDependsOn: ['case', 'kind', 'rate', 'due'],
        defaultWidths: [6, 6, 12]
    })
    accountId?: string;

    /**
     * When the VAT is owed or deducted.
     */
    @Property.string({
        displayName: () => getLabels().owed,
        display: record => hasDay(record),
        displayStyle: 'dropdown',
        options: record => [
            { label: getLabels().owedByEntry, value: 'ENTRY' },
            { label: getLabels().owedOnDay, value: 'DAY' },
            // VAT of what was bought from a supplier who bills none never waits for a payment, and neither does what has none
            ...JournalEntryVatPurchaseUtilities.isPurchase(record.case) || record.case === VatCase.UNCHARGED
                ? []
                : [{ label: getLabels().owedOncePaid, value: 'PAYMENT' }]
        ],
        default: 'ENTRY',
        defaultWidths: [6, 6, 12]
    })
    due?: JournalEntryVatDue;

    /**
     * The day it is owed or deducted on, when it is another one.
     */
    @Property.date({
        displayName: () => getLabels().owedOn,
        description: (record, context?: JournalEntryVatContext) => record.case === VatCase.INPUT_TAX
            ? getLabels().owedOnHint
            : JournalEntryVatPurchaseUtilities.findKind(getPurchaseAccounts(context), record.kind)?.dayDescription ?? '',
        display: record => record.due === 'DAY' && hasDay(record),
        defaultWidths: [6, 6, 12]
    })
    owedOn?: Date;

    /**
     * Whether it takes back VAT of what will not be paid.
     */
    @Property.boolean({
        displayName: () => getLabels().writtenOff,
        display: record => isOfRate(record) && ((record.net ?? 0) < 0 || (record.tax ?? 0) < 0),
        required: false,
        defaultWidths: [12, 12, 12]
    })
    writtenOff?: boolean;

    /**
     * Whether it is of money received before the company charged VAT, for work done since, which a return states apart.
     */
    @Property.boolean({
        displayName: () => getLabels().receivedUntaxed,
        display: (record, context?: JournalEntryVatContext) => record.case === VatCase.TAXED
            && record.rate !== 0
            && record.writtenOff !== true
            && BookkeepingVatMethodUtilities.hasStartedCharging(context?.vatBooks?.methods ?? []),
        required: false,
        defaultWidths: [12, 12, 12]
    })
    receivedUntaxed?: boolean;
}

/**
 * Whether a record is of something sold or bought at a VAT rate the document bills.
 * @param record - The record.
 * @returns Whether it is.
 */
function isOfRate(record: Partial<JournalEntryVatRecord>): boolean {
    return record.case === VatCase.TAXED || record.case === VatCase.INPUT_TAX;
}

/**
 * Whether a record is of a VAT rate, which import VAT isn't.
 * @param record - The record.
 * @param context - What the form holds beside.
 * @returns Whether it is.
 */
function hasRate(record: Partial<JournalEntryVatRecord>, context: JournalEntryVatContext | undefined): boolean {
    return isOfRate(record) || (
        JournalEntryVatPurchaseUtilities.isPurchase(record.case)
        && !JournalEntryVatPurchaseUtilities.isWithoutRate(getPurchaseAccounts(context), record.kind)
    );
}

/**
 * Whether a record has an amount before tax.
 * @param record - The record.
 * @param context - What the form holds beside.
 * @returns Whether it does.
 */
function hasNet(record: Partial<JournalEntryVatRecord>, context: JournalEntryVatContext | undefined): boolean {
    return hasRate(record, context) || isWithoutVat(record);
}

/**
 * Whether the VAT of a record, or what is sold without any, counts on a day.
 * @param record - The record.
 * @returns Whether it does.
 */
function hasDay(record: Partial<JournalEntryVatRecord>): boolean {
    return isOfRate(record) || isWithoutVat(record) || JournalEntryVatPurchaseUtilities.isPurchase(record.case);
}

/**
 * Whether a record is of something sold without VAT, exempt from it or not.
 * @param record - The record.
 * @returns Whether it is.
 */
function isWithoutVat(record: Partial<JournalEntryVatRecord>): boolean {
    return record.case === VatCase.EXEMPT || record.case === VatCase.UNCHARGED;
}

/**
 * Whether a record holds VAT, which something at a rate of 0 % doesn't.
 * @param record - The record.
 * @param context - What the form holds beside.
 * @returns Whether it does.
 */
function hasTax(record: Partial<JournalEntryVatRecord>, context: JournalEntryVatContext | undefined): boolean {
    return record.case === VatCase.TRANSFER || (hasRate(record, context) ? record.rate !== 0 : JournalEntryVatPurchaseUtilities.isPurchase(record.case));
}

/**
 * Finds the ids of the accounts the VAT of a record may be booked on.
 * @param record - The record.
 * @param context - What the form holds beside.
 * @returns The ids, or undefined for every account.
 */
function findAccountIds(record: Partial<JournalEntryVatRecord>, context: JournalEntryVatContext | undefined): string[] | undefined {
    return context?.vatAccounts == undefined ? undefined : JournalEntryVatAccountUtilities.resolveFittingIds(record, context.vatAccounts);
}

/**
 * Gets the accounts of what was bought from a supplier who bills no VAT.
 * @param context - What the form holds beside.
 * @returns The accounts, none for books without.
 */
function getPurchaseAccounts(context: JournalEntryVatContext | undefined): VatPurchaseAccountDetailsModel[] {
    return context?.vatBooks?.purchaseAccounts ?? [];
}

/**
 * Gets what may be sold without VAT although it isn't exempt.
 * @param context - What the form holds beside.
 * @returns The kinds, none for books without.
 */
function getUnchargedKinds(context: JournalEntryVatContext | undefined): VatUnchargedKindModel[] {
    return context?.vatBooks?.unchargedKinds ?? [];
}

/**
 * Finds what a return states apart of what a record is of.
 * @param record - The record.
 * @param context - What the form holds beside.
 * @returns The kinds, none for something that isn't sold with VAT or exempt from it.
 */
function findStatedKinds(record: Partial<JournalEntryVatRecord>, context: JournalEntryVatContext | undefined): VatStatedKindModel[] {
    return JournalEntryVatSaleUtilities.findStatedKinds(context?.vatBooks?.statedKinds ?? [], record.case);
}

/**
 * Finds what the VAT ID of the customer decides for a record.
 * @param record - The record.
 * @param context - What the form holds beside.
 * @returns The rule, or undefined for something that doesn't depend on it.
 */
function findVatNumberRule(record: Partial<JournalEntryVatRecord>, context: JournalEntryVatContext | undefined): VatNumberRule | undefined {
    return JournalEntryVatSaleUtilities.findVatNumberRule(getUnchargedKinds(context), record);
}

/**
 * Gets the texts of the VAT, as a text of the form runs in its injection context.
 * @returns The texts of the VAT.
 */
function getLabels(): BookkeepingVatLabels {
    return inject(BOOKKEEPING_CONFIG).labels.vat;
}