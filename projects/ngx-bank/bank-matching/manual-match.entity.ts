import { inject, LOCALE_ID } from '@angular/core';
import { BANK_CONFIG, BankAmountUtilities, BankMatchConversion, BankMatchingLabels, BankMatchTargetOption, BankService } from '@service-soft/ngx-bank/api';
import { Property, StringOption } from '@service-soft/ngx-entity/entity';
import { BankMatchTargetType } from 'zibri-contract';

/**
 * A match the user proposes by hand, as the form of the matching asks for it: the type of the target, the target the
 * findTargets of the BankService searches among the invoices, expenses or accounts of the books, the amount, at most
 * what of the transaction is open, what it pays of an expense in another currency, what the VAT of a payment booked to an
 * account is, and why. The transaction, its currency, what is open and whether it is money received come with the
 * values of the form and don't show. Only used by the matching.
 */
export class ManualMatch {
    /**
     * The id of the transaction, which the question about its VAT is asked for.
     */
    @Property.string({ displayName: 'Transaction', display: false, required: false })
    transactionId!: string;

    /**
     * The currency of the transaction, which the smallest amount and the hints follow.
     */
    @Property.string({ displayName: 'Currency', display: false, required: false })
    currency!: string;

    /**
     * What of the transaction is open, the largest amount.
     */
    @Property.number({ displayName: 'Open', display: false, required: false })
    open!: number;

    /**
     * Whether the transaction is money received, which only offers the invoices paid that way.
     */
    @Property.boolean({ displayName: 'Received', display: false, required: false })
    received!: boolean;

    /**
     * What the bank says was paid in another currency, while nothing of the transaction is matched.
     */
    @Property.string({ displayName: 'Instructed amount', display: false, required: false })
    instructedAmount?: string;

    /**
     * The currency of that amount.
     */
    @Property.string({ displayName: 'Instructed currency', display: false, required: false })
    instructedCurrency?: string;

    /**
     * The id of the expense in another currency the three values below are of. They count for no other target.
     */
    @Property.string({ displayName: 'Converted expense', display: false, required: false })
    convertedId?: string;

    /**
     * The currency of that expense.
     */
    @Property.string({ displayName: 'Currency of the expense', display: false, required: false })
    targetCurrency?: string;

    /**
     * The rate that expense was recorded at, as a decimal string.
     */
    @Property.string({ displayName: 'Rate of the expense', display: false, required: false })
    targetRate?: string;

    /**
     * The type of the target, an invoice at first.
     */
    @Property.string({
        displayName: () => getLabels().targetType,
        displayStyle: 'dropdown',
        restrictToOptions: true,
        loadOptions: async () => await Promise.resolve(resolveTargetTypeOptions()),
        defaultWidths: [12, 6, 6]
    })
    targetType!: BankMatchTargetType;

    /**
     * The id of the target, searched for what the user types, among the targets of its type.
     */
    @Property.string({
        displayName: () => getLabels().target,
        description: match => match.targetType === BankMatchTargetType.ACCOUNT
            ? `${getLabels().targetHint}. ${getLabels().needsPersonHint}`
            : getLabels().targetHint,
        searchOptions: async (search, match) => {
            // injected before the search, while the field runs it in its injection context
            const bankService: BankService = inject(BankService);
            const type: BankMatchTargetType | undefined = match.targetType;
            const targets: BankMatchTargetOption[] = type == undefined ? [] : await bankService.findTargets(type, search, match.received);
            return targets.map(target => ({ label: target.label, value: target.id }));
        },
        loadOptionsDependsOn: ['targetType'],
        // the first match of a payment pays what the bank says was paid
        change: async match => await resolveConverted(match),
        defaultWidths: [12, 6, 6]
    })
    targetId!: string;

    /**
     * The amount, in the minor units of the currency, at most what is open.
     */
    @Property.number({
        displayName: () => inject(BANK_CONFIG).labels.common.amount,
        description: match => {
            const format: Intl.NumberFormat = BankAmountUtilities.resolveFormat(match.currency ?? '', inject(LOCALE_ID));
            return getLabels().amountHint(BankAmountUtilities.format(String(match.open ?? 0), format));
        },
        min: match => 10 ** -BankAmountUtilities.resolveFractionDigits(match.currency ?? ''),
        max: match => match.open,
        defaultWidths: [12, 6, 6]
    })
    amount!: number;

    /**
     * What the payment pays of an expense in another currency, in the currency of the expense. Filled in with what the bank
     * says was paid, or with the whole expense where the payment is about that.
     */
    @Property.custom<ManualMatch, number>({
        // the field names the currency in its label
        displayName: 'Paid of the expense',
        component: async () => (await import('./match-target-amount-field.component')).MatchTargetAmountFieldComponent,
        display: match => isConverted(match),
        required: match => isConverted(match),
        defaultWidths: [12, 6, 6]
    })
    targetAmount?: number;

    /**
     * What the VAT of a payment booked to an account of the books is, where the api asks for it, also of money received for
     * something sold.
     */
    @Property.custom<ManualMatch, string>({
        displayName: () => getLabels().vatKind,
        component: async () => (await import('./match-vat-field.component')).MatchVatFieldComponent,
        display: match => match.targetType === BankMatchTargetType.ACCOUNT && match.targetId != undefined,
        required: false,
        defaultWidths: [12, 12, 12]
    })
    vatKind?: string;

    /**
     * Why the user proposes the match, for the person who approves it.
     */
    @Property.string({
        displayName: () => getLabels().reason,
        description: () => getLabels().reasonHint,
        required: false,
        defaultWidths: [12, 6, 6]
    })
    reason?: string;
}

/**
 * Gets the texts of the matching, in the injection context of a field.
 * @returns The labels of provideBankConfig.
 */
function getLabels(): BankMatchingLabels {
    return inject(BANK_CONFIG).labels.matching;
}

/**
 * Whether a match says what it pays of an expense in another currency: once that is known of the expense chosen.
 * @param match - The match.
 * @returns Whether it does.
 */
function isConverted(match: Partial<ManualMatch>): boolean {
    return match.targetType === BankMatchTargetType.EXPENSE && match.targetId != undefined && match.targetId === match.convertedId;
}

/**
 * Resolves what the payment pays of the target chosen, in the injection context of its field.
 * @param match - The match.
 * @returns The values of an expense in another currency, or without them for any other target.
 */
async function resolveConverted(match: Partial<ManualMatch>): Promise<Partial<ManualMatch>> {
    const { targetType, targetId, currency, open, instructedAmount, instructedCurrency } = match;
    const conversion: BankMatchConversion | undefined = targetType !== BankMatchTargetType.EXPENSE || targetId == undefined || currency == undefined
        ? undefined
        : await inject(BankService).findConversion({ currency, amount: String(open ?? 0), instructedAmount, instructedCurrency }, targetId);
    return {
        convertedId: conversion == undefined ? undefined : targetId,
        targetCurrency: conversion?.currency,
        targetRate: conversion?.rate,
        targetAmount: conversion?.amount == undefined ? undefined : Number(conversion.amount)
    };
}

/**
 * Resolves the types of targets the user matches with, in the injection context of the field.
 * @returns Each type, by its name.
 */
function resolveTargetTypeOptions(): StringOption[] {
    const names: Record<BankMatchTargetType, string> = inject(BANK_CONFIG).labels.common.targetTypes;
    return Object.values(BankMatchTargetType).map(type => ({ label: names[type], value: type }));
}