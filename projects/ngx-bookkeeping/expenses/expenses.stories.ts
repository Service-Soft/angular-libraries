import { Meta, StoryObj } from '@storybook/angular';
import { ExpenseModel, PaginationResult } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { ACCOUNT_IDS, ACCOUNTS, DRAFT_EXPENSE, E_INVOICE_PROPOSAL, EXPENSE_IDS, EXPENSE_PAGE, HOSTING_EXPENSE, HOSTING_SUPPLIER, HOSTING_SUPPLIER_ID, LAPTOP_ASSET, LAPTOP_EXPENSE, LAPTOP_PROPOSAL, OFFICE_EQUIPMENT, RECORDED_EXPENSE, SUPPLIER, SUPPLIER_EXPENSE_PAGE, SUPPLIER_ID, VAT_DOMESTIC_QUESTION, VAT_EU_QUESTION, VAT_EU_TAXED_QUESTION, VAT_NO_QUESTION, VAT_SETTINGS } from '../fixtures/bookkeeping.fixtures';
import { ExpensesComponent } from './expenses.component';

const EXPENSES: string = 'GET expenses';

const RECEIPTS: string = 'POST expense-receipts';

const meta: Meta<ExpensesComponent> = {
    title: 'Bookkeeping/Expenses',
    component: ExpensesComponent,
    render: args => ({ props: args, template: '<ngx-expenses class="max-w-4xl" [canManage]="canManage" />' }),
    args: { canManage: true }
};
export default meta;

type Story = StoryObj<ExpensesComponent>;

const RECORDED_DRAFT: ExpenseModel = { ...DRAFT_EXPENSE, recordedAt: new Date() };

// a draft is changed, recorded or deleted, a recorded expense corrected, and a new one entered in the dialog.
export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer(EXPENSE_PAGE),
            [`GET expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(DRAFT_EXPENSE),
            [`GET expenses/${EXPENSE_IDS.recorded}`]: BookkeepingStoryUtilities.getAnswer(RECORDED_EXPENSE),
            [`PUT expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(DRAFT_EXPENSE),
            [`POST expenses/${EXPENSE_IDS.draft}/recording`]: BookkeepingStoryUtilities.getAnswer(RECORDED_DRAFT),
            [`DELETE expenses/${EXPENSE_IDS.draft}`]: { status: 204 },
            [RECEIPTS]: { status: 201, body: { id: EXPENSE_IDS.receipt } },
            'POST expenses': BookkeepingStoryUtilities.getAnswer(DRAFT_EXPENSE),
            [`POST expenses/${EXPENSE_IDS.recorded}/correction`]: BookkeepingStoryUtilities.getAnswer(RECORDED_EXPENSE)
        })
    ]
};

// without the permission to manage expenses, their receipts are only downloaded, and an expense opens to read it.
export const ReadOnly: Story = {
    args: { canManage: false },
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer(EXPENSE_PAGE),
            [`GET expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(DRAFT_EXPENSE),
            [`GET expenses/${EXPENSE_IDS.recorded}`]: BookkeepingStoryUtilities.getAnswer(RECORDED_EXPENSE)
        })
    ]
};

// books with a VAT method, whose expenses of an earlier month ask for the day their document was received.
export const WithVat: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET settings': BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS),
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer(EXPENSE_PAGE),
            [`GET expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(DRAFT_EXPENSE),
            [`PUT expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(DRAFT_EXPENSE)
        })
    ]
};

const PAGE_OF_MANY: PaginationResult<ExpenseModel> = { ...EXPENSE_PAGE, totalAmount: 64 };

export const Pages: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [EXPENSES]: BookkeepingStoryUtilities.getAnswer(PAGE_OF_MANY) })]
};

const EMPTY_PAGE: PaginationResult<ExpenseModel> = { items: [], totalAmount: 0 };

export const NoExpenses: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [EXPENSES]: BookkeepingStoryUtilities.getAnswer(EMPTY_PAGE) })]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [EXPENSES]: { status: 503 } })]
};

const SUPPLIER_DRAFT: ExpenseModel = { ...DRAFT_EXPENSE, supplier: SUPPLIER, supplierId: SUPPLIER_ID };

// the expenses of one supplier of the app, like on its page: a new one is saved for it, starting with its supplier.
export const ForASupplier: Story = {
    name: 'For a supplier',
    args: { supplierId: SUPPLIER_ID, supplier: SUPPLIER },
    render: args => ({
        props: args,
        template: '<ngx-expenses class="max-w-4xl" [canManage]="canManage" [supplierId]="supplierId" [supplier]="supplier" />'
    }),
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer(SUPPLIER_EXPENSE_PAGE),
            [RECEIPTS]: { status: 201, body: { id: EXPENSE_IDS.receipt } },
            'POST expenses': BookkeepingStoryUtilities.getAnswer(SUPPLIER_DRAFT)
        })
    ]
};

// a draft of several items: one is posted on another account, and returned bottles take off their rate. Its document
// states a cent more VAT than the items add up to.
const DRAFT_WITH_ITEMS: ExpenseModel = {
    ...DRAFT_EXPENSE,
    items: [
        { description: 'Desk lamp', rate: 19, net: '100', tax: '19', accountId: OFFICE_EQUIPMENT.id },
        { description: 'Paper', rate: 19, net: '40', tax: '7.6', accountId: ACCOUNT_IDS.rent },
        { description: 'Coffee beans', rate: 7, net: '30', tax: '2.1' },
        { description: 'Returned bottles', rate: 19, net: '-10', tax: '-1.9' }
    ],
    totals: [{ rate: 19, net: '130', tax: '24.71' }, { rate: 7, net: '30', tax: '2.1' }]
};

export const WithItems: Story = {
    name: 'With items',
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET accounts': BookkeepingStoryUtilities.getAnswer([OFFICE_EQUIPMENT, ...ACCOUNTS]),
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer({ items: [DRAFT_WITH_ITEMS], totalAmount: 1 }),
            [`GET expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(DRAFT_WITH_ITEMS),
            [`PUT expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(DRAFT_WITH_ITEMS)
        })
    ]
};

// documents of a supplier from another country without VAT, for which the form asks why and shows the VAT the company owes
// itself. The draft has items for different reasons.
const HOSTING_DRAFT: ExpenseModel = {
    ...DRAFT_EXPENSE,
    supplier: { ...HOSTING_SUPPLIER, countryId: 'IE' },
    supplierId: HOSTING_SUPPLIER_ID,
    documentNumber: 'EH-2026-04',
    items: [
        { description: 'Hosting', rate: 0, net: '49', tax: '0', vatKind: 'EU_SERVICE', owedRate: 19 },
        { description: 'E-book', rate: 0, net: '20', tax: '0', vatKind: 'EU_SERVICE', owedRate: 7 },
        { description: 'Ticket to the conference in Dublin', rate: 0, net: '300', tax: '0', vatKind: 'NONE' }
    ],
    totals: [
        { rate: 0, net: '49', tax: '0', vatKind: 'EU_SERVICE', owedRate: 19 },
        { rate: 0, net: '20', tax: '0', vatKind: 'EU_SERVICE', owedRate: 7 },
        { rate: 0, net: '300', tax: '0', vatKind: 'NONE' }
    ]
};

// a draft in US dollars, whose rate is published, one in a currency without a rate, which it was given by hand, and a recorded one,
// which shows what it was posted at.
const DOLLAR_DRAFT: ExpenseModel = { ...DRAFT_EXPENSE, documentNumber: 'EO-2026-05', currency: 'USD' };

const ENTERED_DRAFT: ExpenseModel = {
    ...DRAFT_EXPENSE,
    id: EXPENSE_IDS.laptop,
    documentNumber: 'MT-44',
    currency: 'MVR',
    exchange: { rate: '18.0125', vatRates: [], isVatOpen: false }
};

const DOLLAR_EXPENSE: ExpenseModel = {
    ...RECORDED_EXPENSE,
    currency: 'USD',
    exchange: {
        rate: '1.15',
        ratedOn: new Date('2026-03-18T00:00:00.000Z'),
        vatRates: [{ month: new Date('2026-03-01T00:00:00.000Z'), rate: '1.1455', isLater: false }],
        isVatOpen: false
    }
};

export const OtherCurrencies: Story = {
    name: 'In other currencies',
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer({ items: [DOLLAR_DRAFT, ENTERED_DRAFT, DOLLAR_EXPENSE], totalAmount: 3 }),
            'GET exchange-rate': BookkeepingStoryUtilities.getAnswer({ rate: '1.1698', ratedOn: new Date('2026-04-01T00:00:00.000Z') }),
            // eslint-disable-next-line unicorn/no-null -- the api answers null for a currency no rate is published of
            'GET exchange-rate?currency=MVR': BookkeepingStoryUtilities.getAnswer({ rate: null, ratedOn: null }),
            [`GET expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(DOLLAR_DRAFT),
            [`GET expenses/${EXPENSE_IDS.laptop}`]: BookkeepingStoryUtilities.getAnswer(ENTERED_DRAFT),
            [`GET expenses/${EXPENSE_IDS.recorded}`]: BookkeepingStoryUtilities.getAnswer(DOLLAR_EXPENSE),
            [`PUT expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(DOLLAR_DRAFT),
            [`PUT expenses/${EXPENSE_IDS.laptop}`]: BookkeepingStoryUtilities.getAnswer(ENTERED_DRAFT)
        })
    ]
};

// what the bill of a carrier states for goods from outside the EU: its fee, the import VAT it paid and customs duty.
const CARRIER_DRAFT: ExpenseModel = {
    ...DRAFT_EXPENSE,
    supplier: { ...DRAFT_EXPENSE.supplier, name: 'Sample Express GmbH', countryId: 'DE' },
    documentNumber: 'SE-20871',
    items: [
        { description: 'Fee for paying customs', rate: 19, net: '10', tax: '1.90' },
        { description: 'Import VAT', rate: 0, net: '57', tax: '0', vatKind: 'IMPORT_VAT' },
        { description: 'Customs duty', rate: 0, net: '12', tax: '0', vatKind: 'NONE' }
    ],
    totals: [
        { rate: 19, net: '10', tax: '1.90' },
        { rate: 0, net: '57', tax: '0', vatKind: 'IMPORT_VAT' },
        { rate: 0, net: '12', tax: '0', vatKind: 'NONE' }
    ]
};

export const ImportVat: Story = {
    name: 'With import VAT',
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET settings': BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS),
            'GET vat-purchase-question': BookkeepingStoryUtilities.getAnswer(VAT_DOMESTIC_QUESTION),
            'GET vat-purchase-question?rate=19': BookkeepingStoryUtilities.getAnswer(VAT_NO_QUESTION),
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer({ items: [CARRIER_DRAFT], totalAmount: 1 }),
            [`GET expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(CARRIER_DRAFT),
            [`PUT expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(CARRIER_DRAFT)
        })
    ]
};

// what a supplier from another country bills with German VAT, for more than a year: the form asks what that VAT is, and how it
// was supplied.
const LONG_DRAFT: ExpenseModel = {
    ...DRAFT_EXPENSE,
    supplier: { ...HOSTING_SUPPLIER, countryId: 'IE' },
    supplierId: HOSTING_SUPPLIER_ID,
    documentNumber: 'EH-2026-07',
    performanceStart: new Date('2026-04-01T00:00:00.000Z'),
    performanceEnd: new Date('2028-03-31T00:00:00.000Z'),
    items: [
        { description: 'Hosting for two years', rate: 19, net: '600', tax: '114', vatKind: 'EU_SERVICE', owedRate: 19 },
        { description: 'Server from the warehouse in Germany', rate: 19, net: '400', tax: '76', vatKind: 'SUPPLIER_VAT' }
    ],
    totals: [
        { rate: 19, net: '600', tax: '114', vatKind: 'EU_SERVICE', owedRate: 19 },
        { rate: 19, net: '400', tax: '76', vatKind: 'SUPPLIER_VAT' }
    ]
};

export const VatFromAbroad: Story = {
    name: 'VAT of a supplier from abroad',
    args: { supplierId: HOSTING_SUPPLIER_ID, supplier: HOSTING_SUPPLIER },
    render: args => ({
        props: args,
        template: '<ngx-expenses class="max-w-4xl" [canManage]="canManage" [supplierId]="supplierId" [supplier]="supplier" />'
    }),
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET settings': BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS),
            'GET vat-purchase-question': BookkeepingStoryUtilities.getAnswer(VAT_EU_QUESTION),
            'GET vat-purchase-question?rate=19': BookkeepingStoryUtilities.getAnswer(VAT_EU_TAXED_QUESTION),
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer({ items: [LONG_DRAFT], totalAmount: 1 }),
            [`GET expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(LONG_DRAFT),
            [`PUT expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(LONG_DRAFT)
        })
    ]
};

export const WithoutVat: Story = {
    name: 'Without VAT',
    args: { supplierId: HOSTING_SUPPLIER_ID, supplier: HOSTING_SUPPLIER },
    render: args => ({
        props: args,
        template: '<ngx-expenses class="max-w-4xl" [canManage]="canManage" [supplierId]="supplierId" [supplier]="supplier" />'
    }),
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET settings': BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS),
            'GET vat-purchase-question': BookkeepingStoryUtilities.getAnswer(VAT_EU_QUESTION),
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer({ items: [HOSTING_DRAFT, HOSTING_EXPENSE], totalAmount: 2 }),
            [`GET expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(HOSTING_DRAFT),
            [`GET expenses/${EXPENSE_IDS.hosting}`]: BookkeepingStoryUtilities.getAnswer(HOSTING_EXPENSE),
            [`PUT expenses/${EXPENSE_IDS.draft}`]: BookkeepingStoryUtilities.getAnswer(HOSTING_DRAFT),
            'POST expenses': BookkeepingStoryUtilities.getAnswer(HOSTING_DRAFT)
        })
    ]
};

// an app with suppliers of its own: the form of an expense offers them, and its list ends with adding one.
export const WithSuppliers: Story = {
    name: 'With suppliers',
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer(EXPENSE_PAGE),
            [RECEIPTS]: { status: 201, body: { id: EXPENSE_IDS.receipt } },
            'POST expense-receipts/proposal': BookkeepingStoryUtilities.getAnswer(E_INVOICE_PROPOSAL),
            'POST expenses': BookkeepingStoryUtilities.getAnswer(SUPPLIER_DRAFT)
        }, {
            resolveSuppliers: async () => await Promise.resolve([
                { id: SUPPLIER_ID, label: SUPPLIER.name, supplier: SUPPLIER },
                // eslint-disable-next-line unicorn/no-null -- the api takes null for a supplier without an address
                { id: 'hosting', label: 'Example Hosting GmbH', supplier: { name: 'Example Hosting GmbH', address: null, vatId: 'DE123123123' } }
            ]),
            addSupplier: async seller => await Promise.resolve({
                id: 'added',
                label: seller?.name ?? 'New Supplier GmbH',
                // eslint-disable-next-line unicorn/no-null -- the api takes null for a supplier without an address
                supplier: seller ?? { name: 'New Supplier GmbH', address: null, vatId: null }
            })
        })
    ]
};

const LAPTOP_PAGE: PaginationResult<ExpenseModel> = { items: [LAPTOP_EXPENSE, RECORDED_EXPENSE], totalAmount: 2 };

// with the permission to manage fixed assets, the expense on the account of the office equipment is recorded as the
// fixed asset it bought.
export const WithFixedAssets: Story = {
    name: 'With fixed assets',
    args: { canManage: false, canManageFixedAssets: true },
    render: args => ({
        props: args,
        template: '<ngx-expenses class="max-w-4xl" [canManage]="canManage" [canManageFixedAssets]="canManageFixedAssets" />'
    }),
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET accounts': BookkeepingStoryUtilities.getAnswer([OFFICE_EQUIPMENT, ...ACCOUNTS]),
            [EXPENSES]: BookkeepingStoryUtilities.getAnswer(LAPTOP_PAGE),
            [`GET expenses/${EXPENSE_IDS.laptop}`]: BookkeepingStoryUtilities.getAnswer(LAPTOP_EXPENSE),
            [`GET expenses/${EXPENSE_IDS.recorded}`]: BookkeepingStoryUtilities.getAnswer(RECORDED_EXPENSE),
            'GET fixed-assets/proposal': BookkeepingStoryUtilities.getAnswer(LAPTOP_PROPOSAL),
            'POST fixed-assets': BookkeepingStoryUtilities.getAnswer(LAPTOP_ASSET)
        })
    ]
};