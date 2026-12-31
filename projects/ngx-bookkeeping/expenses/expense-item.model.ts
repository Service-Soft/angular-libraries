import { inject, LOCALE_ID } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingAmountUtilities, BookkeepingExpensesLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { VatReasonUtilities } from '@service-soft/ngx-bookkeeping/vat-reason';
import { Property } from '@service-soft/ngx-entity/entity';

import { ExpenseVatReasonUtilities } from './expense-vat-reason.utilities';
import { type Expense } from './expense.entity';

/**
 * A part of what the document of an Expense bills, as the user types it: the VAT rate, and either the net or the gross,
 * of which the others are worked out. Its amounts are below 0 for a discount, and in steps of the minor unit of the
 * currency of the expense, like 0.01 for EUR.
 */
export class ExpenseItem {
    /**
     * What it is, undefined for no description.
     */
    @Property.string({ displayName: () => getLabels().itemDescription, required: false, maxLength: 500, defaultWidths: [4, 12, 12] })
    description?: string;

    /**
     * The amount before tax, undefined until it is typed or worked out.
     */
    @Property.number({
        displayName: () => getLabels().net,
        step: (_item, expense?: Partial<Expense>) => BookkeepingAmountUtilities.resolveMinorUnit(expense?.currency),
        defaultWidths: [2, 3, 6]
    })
    net?: number;

    /**
     * The VAT rate in percent, like 19, or 0 for an item without VAT, undefined until it is typed.
     */
    @Property.number({ displayName: () => getLabels().rate, min: 0, max: 100, step: 0.01, defaultWidths: [2, 3, 6] })
    rate?: number;

    /**
     * Its VAT, worked out of the others.
     */
    @Property.number({ displayName: () => getLabels().tax, readonly: true, required: false, defaultWidths: [2, 3, 6] })
    tax?: number;

    /**
     * The amount with VAT, undefined until it is typed or worked out.
     */
    @Property.number({
        displayName: () => getLabels().gross,
        step: (_item, expense?: Partial<Expense>) => BookkeepingAmountUtilities.resolveMinorUnit(expense?.currency),
        defaultWidths: [2, 3, 6]
    })
    gross?: number;

    /**
     * The id of the account it is posted on, undefined for the one of the expense. It only shows while the items are
     * posted on different accounts.
     */
    @Property.string({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.common.account,
        description: () => getLabels().itemAccountHint,
        display: (_item, expense?: Partial<Expense>) => expense?.accountsDiffer === true,
        required: false,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        // the open accounts, and the one of the item, also when it was closed since
        loadOptions: async item => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            item.accountId
        ),
        defaultWidths: [12, 12, 12]
    })
    accountId?: string;

    /**
     * What it is for the VAT, like why it states none, as VatReasonUtilities.resolveCode writes it. It only shows where the books
     * ask for it, like for an item without VAT, and starts with the one of the items of the same rate above it.
     */
    @Property.string({
        displayName: () => getLabels().vatReason,
        description: (item, expense?: Partial<Expense>) => expense?.vatReason?.countryId == undefined
            ? getLabels().vatReasonCountryHint
            : ExpenseVatReasonUtilities.findKind(item, expense.vatReason)?.description ?? '',
        display: (item, expense?: Partial<Expense>) => ExpenseVatReasonUtilities.isAsked(item, expense?.vatReason),
        displayStyle: 'dropdown',
        options: (item, expense?: Partial<Expense>) => {
            const { reasonOwed, reasonZeroRate, reasonOtherRate } = inject(BOOKKEEPING_CONFIG).labels.vat;
            const format: Intl.NumberFormat = new Intl.NumberFormat(inject(LOCALE_ID), { style: 'percent', maximumFractionDigits: 2 });
            const formatRate: (rate: number) => string = rate => format.format(rate / 100);
            return VatReasonUtilities.resolveOptions(VatReasonUtilities.findQuestion(expense?.vatReason, item.rate)?.kinds, {
                formatOwed: (kind, rate) => (rate === 0 ? reasonZeroRate : reasonOwed)(kind, formatRate(rate)),
                formatOtherRate: (rate, usualRate) => reasonOtherRate(formatRate(rate), formatRate(usualRate))
            });
        },
        defaultWidths: [12, 12, 12]
    })
    vatReason?: string;

    // what the form keeps of an item, which isn't saved.
    /**
     * Whether the user typed the gross rather than the net.
     */
    isByGross?: boolean;

    /**
     * The amounts as they were worked out last, which tell the one the user typed since.
     */
    known?: Pick<ExpenseItem, 'net' | 'gross'>;

    /**
     * Whether the user chose its reason, rather than the form filling it in.
     */
    isReasonChosen?: boolean;

    /**
     * The reason as the form filled it in last, which tells one the user chose since.
     */
    knownReason?: string;

    /**
     * The VAT rate it had then, as another one asks for another reason.
     */
    knownRate?: number;
}

/**
 * Gets the texts of the expenses of the app, as a text of the form runs in its injection context.
 * @returns The texts of the expenses.
 */
function getLabels(): BookkeepingExpensesLabels {
    return inject(BOOKKEEPING_CONFIG).labels.expenses;
}