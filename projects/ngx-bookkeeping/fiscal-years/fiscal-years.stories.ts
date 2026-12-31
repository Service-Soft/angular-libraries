import { BookkeepingBankAccountOption } from '@service-soft/ngx-bookkeeping/api';
import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';
import { BookkeepingAccountModel, BookkeepingFiscalYearRequirementsModel, FiscalYearModel, PostingRuleSetModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { ACCOUNT_IDS, ACCOUNTS, FISCAL_YEAR_2026, FISCAL_YEAR_IDS, FISCAL_YEAR_PROPOSAL_2027, FISCAL_YEAR_REQUIREMENTS_2026, FISCAL_YEAR_REQUIREMENTS_WITH_VAT, FISCAL_YEARS, GOODS_ABROAD_ID, POSTING_RULE_SET_2026, POSTING_RULES, RENTED_ID, REVENUE_ABROAD_ID, VAT_ABROAD_ACCOUNTS, VAT_ABROAD_RULE_SET } from '../fixtures/bookkeeping.fixtures';
import { FiscalYearsComponent } from './fiscal-years.component';

const meta: Meta<FiscalYearsComponent> = {
    title: 'Bookkeeping/Fiscal years',
    component: FiscalYearsComponent,
    render: () => ({ template: '<ngx-fiscal-years class="max-w-4xl" canManage />' })
};
export default meta;

type Story = StoryObj<FiscalYearsComponent>;

// the closed fiscal year 2025 and the open fiscal year 2026, which is changed in a dialog.
export const Default: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({})]
};

// without the permission to manage the fiscal years, they are only listed.
export const ReadOnly: Story = {
    render: () => ({ template: '<ngx-fiscal-years class="max-w-4xl" />' }),
    decorators: [BookkeepingStoryUtilities.provideBackend({})]
};

// the dialog that changes the open fiscal year 2026: what it holds for its statements and its posting rules.
export const Edit: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({})],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'tbody button[aria-label^="Edit"]')).click();
    }
};

// the bank accounts of the app, as `resolveBankAccounts` of the config answers them.
const BANK_ACCOUNTS: BookkeepingBankAccountOption[] = [
    { id: 'business', label: 'Business account' },
    { id: 'savings', label: 'Savings account' }
];

// the rule set of 2026 whose bank rule maps the business account to the bank account of the books.
const RULE_SET_WITH_BANK_ACCOUNT: PostingRuleSetModel = {
    ...POSTING_RULE_SET_2026,
    rules: { ...POSTING_RULES, bankAccounts: [{ bankAccountId: 'business', accountId: ACCOUNT_IDS.bank }] }
};

/**
 * Opens the dialog that changes the open fiscal year 2026 on its posting rules.
 * @param context - The context of the story.
 * @param context.canvasElement - The element the story is rendered in.
 */
async function openPostingRules({ canvasElement }: { canvasElement: HTMLElement }): Promise<void> {
    (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'tbody button[aria-label^="Edit"]')).click();
    // the dialog is opened on the body, outside of the story.
    (await DomTestingUtilities.waitForElement<HTMLElement>(canvasElement.ownerDocument, '[role="tab"]', 'Posting rules')).click();
}

// the posting rules with the bank accounts of the app: the business account has its rule, and one more can be added,
// for the savings account.
export const EditBankAccounts: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend(
            {
                'GET posting-rule-sets': BookkeepingStoryUtilities.getAnswer([RULE_SET_WITH_BANK_ACCOUNT])
            },
            { resolveBankAccounts: async () => await Promise.resolve(BANK_ACCOUNTS) }
        )
    ],
    play: openPostingRules
};

// while the app has no bank account, the info button beside the list says so, and the list offers no rule.
export const EditWithoutBankAccounts: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({}, { resolveBankAccounts: async () => await Promise.resolve([]) })],
    play: openPostingRules
};

// the requirements of an api with a register of the fixed assets.
const REQUIREMENTS_WITH_FIXED_ASSETS: BookkeepingFiscalYearRequirementsModel = {
    ...FISCAL_YEAR_REQUIREMENTS_2026,
    postingRuleFields: [
        ...FISCAL_YEAR_REQUIREMENTS_2026.postingRuleFields,
        'depreciationAccountId',
        'fixedAssetWriteDownAccountId',
        'fixedAssetWriteUpAccountId',
        'fixedAssetAccounts'
    ]
};

// the fixtures have few asset accounts, the money in transit stands for one of fixed assets.
const RULE_SET_WITH_FIXED_ASSETS: PostingRuleSetModel = {
    ...POSTING_RULE_SET_2026,
    rules: {
        ...POSTING_RULES,
        fixedAssetAccounts: [{ accountIds: [ACCOUNT_IDS.transit, ACCOUNT_IDS.bank], depreciationAccountId: ACCOUNT_IDS.rent }]
    }
};

// the accounts of the fixed assets of some asset accounts, beside those of every fixed asset.
export const EditFixedAssetAccounts: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET posting-rule-sets': BookkeepingStoryUtilities.getAnswer([RULE_SET_WITH_FIXED_ASSETS]),
            [`POST fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: BookkeepingStoryUtilities.getAnswer(REQUIREMENTS_WITH_FIXED_ASSETS)
        })
    ],
    play: openPostingRules
};

// the fixtures have one account of VAT, which stands for the others.
// the accounts only books with VAT have, beside the ones of the fixtures.
const NOT_DUE_ID: string = 'b618192b-1c5f-47da-88b9-04d637c9254b';
const PREPAYMENTS_ID: string = 'c7292a3c-2d60-48eb-99ca-15e748da365c';
const ACCOUNTS_WITH_VAT: BookkeepingAccountModel[] = ACCOUNTS.flatMap(account => {
    return account.id === ACCOUNT_IDS.outputTax
        ? [
            { ...account, id: NOT_DUE_ID, number: '1766', name: 'Output tax 19 % not due' },
            account,
            { ...account, id: PREPAYMENTS_ID, number: '1780', name: 'VAT prepayments' }
        ]
        : [account];
});

const RULE_SET_WITH_VAT: PostingRuleSetModel = {
    ...POSTING_RULE_SET_2026,
    rules: {
        ...POSTING_RULES,
        revenueAccounts: VAT_ABROAD_RULE_SET.rules.revenueAccounts,
        outputTaxNotDueAccounts: [{ rate: 19, accountId: NOT_DUE_ID }],
        vatSettlementAccountIds: [PREPAYMENTS_ID]
    }
};

// the accounts of services and goods for businesses abroad, of what is exempt, of VAT that isn't due yet, of VAT settled
// with the tax office and of the payments of its returns.
export const EditVatAccounts: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend(
            {
                'GET accounts': BookkeepingStoryUtilities.getAnswer([
                    ...ACCOUNTS_WITH_VAT,
                    ...VAT_ABROAD_ACCOUNTS.filter(({ id }) => [REVENUE_ABROAD_ID, GOODS_ABROAD_ID, RENTED_ID].includes(id))
                ]),
                'GET posting-rule-sets': BookkeepingStoryUtilities.getAnswer([RULE_SET_WITH_VAT]),
                [`POST fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: BookkeepingStoryUtilities.getAnswer(FISCAL_YEAR_REQUIREMENTS_WITH_VAT)
            },
            { conformances: { ustg: 'VAT Act' } }
        )
    ],
    play: openPostingRules
};

// what the returns of the VAT depend on that the books don't hold.
export const EditVatValues: Story = {
    decorators: EditVatAccounts.decorators,
    play: Edit.play
};

// the books have no fiscal year: the first is added with its first day, what the company was before it and the notice
// of the api that its E-Bilanz is filed elsewhere.
export const AddFirstFiscalYear: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET fiscal-years': { status: 200, body: [] },
            'POST fiscal-years/proposal': BookkeepingStoryUtilities.getAnswer({
                ...FISCAL_YEAR_PROPOSAL_2027,
                /* eslint-disable unicorn/no-null -- the api answers null for a value it has none of */
                start: null,
                end: null,
                isFirst: true,
                conformanceValues: null,
                postingRules: null,
                /* eslint-enable unicorn/no-null */
                requirements: [
                    { paths: ['conformanceValues.hgb-corporation.averageEmployees'], fields: ['averageEmployees'] },
                    { paths: ['conformanceValues.hgb-corporation.before'], fields: ['founded', 'previousSizeClass'] },
                    { paths: ['postingRules.receivablesAccountId'], fields: ['postingRules.receivablesAccountId'] }
                ],
                notices: [
                    'No version of the taxonomy of the E-Bilanz covers a fiscal year starting on 2021-01-01: '
                    + 'mark its E-Bilanz as filed elsewhere once it is closed.'
                ]
            })
        })
    ],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button', 'Add a fiscal year')).click();
    }
};

const EMPTY_FISCAL_YEAR_2027: FiscalYearModel = {
    ...FISCAL_YEAR_2026,
    id: '2f8e6d5c-4b32-4031-8c7b-9e5f4d2c8b63',
    start: new Date('2027-01-01T00:00:00.000Z'),
    end: new Date('2027-12-31T00:00:00.000Z'),
    lastSequence: 0
};

// the fiscal year 2027 nothing is in yet, like one added with the wrong end: the question before deleting it.
export const DeleteEmptyFiscalYear: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            'GET fiscal-years': BookkeepingStoryUtilities.getAnswer([...FISCAL_YEARS, EMPTY_FISCAL_YEAR_2027]),
            [`DELETE fiscal-years/${EMPTY_FISCAL_YEAR_2027.id}`]: BookkeepingStoryUtilities.getAnswer(EMPTY_FISCAL_YEAR_2027)
        })
    ],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'tbody button[aria-label^="Delete"]')).click();
    }
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ 'GET fiscal-years': { status: 503 } })]
};