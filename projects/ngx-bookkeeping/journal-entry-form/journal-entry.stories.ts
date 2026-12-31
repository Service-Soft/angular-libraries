import { ChangeDetectionStrategy, Component, input, InputSignal, linkedSignal, WritableSignal } from '@angular/core';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { Meta, StoryObj } from '@storybook/angular';
import { VatCase, VatMethod } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { ACCOUNT_IDS, GOODS_ABROAD_ID, RENTED_ID, REVENUE_ABROAD_ID, VAT_ABROAD_ACCOUNTS, VAT_ABROAD_RULE_SET, VAT_ACCOUNT_IDS, VAT_PAYMENT_ACCOUNTS, VAT_PURCHASE_ACCOUNTS, VAT_RULE_SET_2026, VAT_STATED_KINDS, VAT_UNCHARGED_KINDS } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryVatAccount } from './journal-entry-vat-account.model';
import { JournalEntryVatAccountUtilities } from './journal-entry-vat-account.utilities';
import { JournalEntry } from './journal-entry.entity';

// debit above zero, credit below, as an entry balances to zero.
type Line = [accountId: string, amount: number];

@Component({
    selector: 'ngx-journal-entry-story',
    template: '<form class="max-w-3xl"><ngx-entity-form [entity]="entity" [(value)]="value" /></form>',
    imports: [EntityFormComponent],
    changeDetection: ChangeDetectionStrategy.OnPush
})
class JournalEntryStoryComponent {
    readonly entry: InputSignal<Partial<JournalEntry>> = input.required<Partial<JournalEntry>>();

    protected readonly entity: typeof JournalEntry = JournalEntry;

    protected readonly value: WritableSignal<Partial<JournalEntry>> = linkedSignal(() => this.entry());
}

const meta: Meta<JournalEntryStoryComponent> = {
    title: 'Bookkeeping/Journal entry form',
    component: JournalEntryStoryComponent,
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'GET accounts': BookkeepingStoryUtilities.getAnswer(VAT_ABROAD_ACCOUNTS) })]
};
export default meta;

type Story = StoryObj<JournalEntryStoryComponent>;

const { bank, receivables, revenue, outputTax, rent } = ACCOUNT_IDS;
const { inputTax, waitingTax, discount, assetSales, buyerVat, buyerInputTax, importVat } = VAT_ACCOUNT_IDS;

function getStory(lines: Line[], method: VatMethod = VatMethod.INVOICED, values: Partial<JournalEntry> = {}): Story {
    const day: Date = new Date(2026, 2, 10);
    return {
        args: {
            entry: {
                currency: 'EUR',
                text: 'Hosting',
                documentDate: day,
                postingDate: day,
                vatBooks: {
                    methods: [{ method, validFrom: new Date('2026-01-01T00:00:00.000Z') }],
                    ruleSets: [VAT_ABROAD_RULE_SET],
                    purchaseAccounts: VAT_PURCHASE_ACCOUNTS,
                    unchargedKinds: VAT_UNCHARGED_KINDS,
                    statedKinds: VAT_STATED_KINDS,
                    paymentAccounts: VAT_PAYMENT_ACCOUNTS
                },
                lines: lines.map(([accountId, amount]) => amount < 0 ? { accountId, credit: -amount } : { accountId, debit: amount }),
                ...values
            }
        }
    };
}

// the lines say what the entry means for the VAT, so nothing is asked.
export const Sale: Story = getStory([[receivables, 1190], [revenue, -1000], [outputTax, -190]]);

// the revenue was booked with its VAT, which a button splits off.
export const WithoutVat: Story = getStory([[bank, 1190], [revenue, -1190]]);

// the amounts don't fit, and only the user knows which one is wrong.
export const OtherAmount: Story = getStory([[bank, 1180], [revenue, -1000], [outputTax, -180]]);

// the VAT waits for the customer to pay.
export const Unpaid: Story = getStory([[receivables, 1190], [revenue, -1000], [waitingTax, -190]], VatMethod.RECEIVED);

// the VAT waits for the customer to pay, but is booked as owed. A button moves it.
export const WrongAccount: Story = getStory([[receivables, 1190], [revenue, -1000], [outputTax, -190]], VatMethod.RECEIVED);

// the month the VAT is deducted in depends on when the document came.
export const PurchaseOfAnotherMonth: Story = getStory(
    [[rent, 1000], [inputTax, 190], [bank, -1190]],
    VatMethod.INVOICED,
    { postedOn: new Date(2026, 3, 2) }
);

// no account says why the VAT is taken back.
export const TakenBack: Story = getStory([[discount, 20], [outputTax, 3.8], [receivables, -23.8]]);

const SERVICE: Line[] = [[rent, 100], [buyerInputTax, 19], [buyerVat, -19], [bank, -100]];

// the account is for several kinds of purchases, so the form asks which one it is, and when the work was done.
export const ServiceFromAbroad: Story = getStory(SERVICE);

// the credit note of a supplier abroad: the same accounts on the other side.
export const CreditNoteFromAbroad: Story = getStory(
    SERVICE.map(([accountId, amount]) => [accountId, -amount]),
    VatMethod.INVOICED,
    { vatPurchaseKind: 'EU_SERVICE' }
);

// customs charged the VAT, which has no rate and no amount before tax.
export const ImportVat: Story = getStory([[importVat, 57], [bank, -57]], VatMethod.INVOICED, { performanceStart: new Date(2026, 2, 4) });

// the input tax of VAT that no line owes.
export const InputTaxNobodyOwes: Story = getStory([[rent, 100], [buyerInputTax, 19], [bank, -119]]);

// something bought is paid, and the lines don't say what its VAT is.
export const PurchaseWithoutVat: Story = getStory([[rent, 100], [bank, -100]]);

// a payment provider kept its fee of a sale, whose VAT the lines say, but not that of the fee.
export const SaleWithFee: Story = getStory([[bank, 1180], [rent, 10], [revenue, -1000], [outputTax, -190]]);

// a machine is sold used, and the lines don't say what its VAT is.
export const SaleWithoutVat: Story = getStory([[bank, 595], [assetSales, -595]]);

// the VAT of the sale is on a line, but it is not that of the sale less its discount.
export const SaleWithDiscount: Story = getStory([[receivables, 1180], [discount, 10], [revenue, -1000], [outputTax, -190]]);

// a platform kept its fee of a machine sold used, whose VAT says nothing about that of the fee.
export const AssetSaleWithFee: Story = getStory([[bank, 585], [rent, 10], [assetSales, -500], [outputTax, -95]]);

const vatAccounts: JournalEntryVatAccount[]
    = JournalEntryVatAccountUtilities.resolveAccounts(VAT_RULE_SET_2026.rules, VAT_RULE_SET_2026.rules, VAT_PURCHASE_ACCOUNTS);

// a service for a business in another EU country, by the account it is booked on.
export const SaleAbroad: Story = getStory([[receivables, 1000], [REVENUE_ABROAD_ID, -1000]]);

// goods for a business in another EU country, which are free of VAT only with its VAT ID.
export const GoodsAbroad: Story = getStory([[receivables, 1000], [GOODS_ABROAD_ID, -1000]]);

// the rent of a flat, which is exempt from VAT and stated apart in the return.
export const ExemptSale: Story = getStory([[receivables, 1000], [RENTED_ID, -1000]]);

// the user describes a sale with VAT, which may be one a return states apart.
export const SaleDescribedByHand: Story = getStory([[receivables, 1190], [revenue, -1000], [outputTax, -190]], VatMethod.INVOICED, {
    vatSource: 'RECORDS',
    vatAccounts,
    vatRecords: [{ case: VatCase.TAXED, statedKind: 'DIGITAL_FOR_PRIVATE_EU', rate: 19, net: 1000, tax: 190, accountId: outputTax, due: 'ENTRY' }]
});

// the user describes what was sold to a customer abroad.
export const SaleAbroadDescribedByHand: Story = getStory([[receivables, 1000], [REVENUE_ABROAD_ID, -1000]], VatMethod.INVOICED, {
    vatSource: 'RECORDS',
    vatAccounts,
    vatRecords: [{ case: VatCase.UNCHARGED, saleKind: 'SERVICE_TO_EU', net: 1000, due: 'ENTRY' }]
});

// the user describes VAT the company owes itself.
export const ServiceDescribedByHand: Story = getStory(SERVICE, VatMethod.INVOICED, {
    vatSource: 'RECORDS',
    vatAccounts,
    vatRecords: [
        { case: 'BUYER_VAT', kind: 'EU_SERVICE', rate: 19, net: 100, tax: 19, accountId: buyerVat, due: 'ENTRY' },
        { case: 'BUYER_INPUT_TAX', kind: 'EU_SERVICE', rate: 19, net: 100, tax: 19, accountId: buyerInputTax, due: 'ENTRY' }
    ]
});

// the user describes the VAT, for what the lines don't say.
export const DescribedByHand: Story = getStory([[receivables, 488.1], [outputTax, -11.9], [rent, -476.2]], VatMethod.INVOICED, {
    vatSource: 'RECORDS',
    vatAccounts,
    vatRecords: [{ rate: 19, net: 62.63, tax: 11.9, accountId: outputTax, due: 'ENTRY' }]
});

// the posting rules name no account for the rate the user describes.
export const DescribedWithoutAccount: Story = getStory([[receivables, 116], [rent, -116]], VatMethod.INVOICED, {
    vatSource: 'RECORDS',
    vatAccounts,
    vatRecords: [{ case: VatCase.TAXED, rate: 16, net: 100, tax: 16, due: 'ENTRY' }]
});