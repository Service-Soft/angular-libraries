/* eslint-disable unicorn/no-null -- the api answers null for every value a row doesn't have, which the fixtures mirror */
import { BasePropertyDefinition, DatePropertyDefinition, EntityDefinition, NumberPropertyDefinition, StringPropertyDefinition } from '@service-soft/entity-form-definitions';
import { BookkeepingAccountAmountModel, BookkeepingAccountModel, BookkeepingAccountType, BookkeepingClosingProposalModel, BookkeepingConformanceFormModel, BookkeepingFiscalYearProposalModel, BookkeepingMonthlyResultsModel, BookkeepingFiscalYearRequirementsModel, BookkeepingObligationAction, BookkeepingObligationExporterModel, BookkeepingObligationFillInModel, BookkeepingObligationModel, BookkeepingLedgerLineModel, BookkeepingLedgerReportModel, BookkeepingSettingsModel, BookkeepingStatementFormChoicesModel, BookkeepingStatementModel, BookkeepingStatementPositionModel, BookkeepingStatementType, BookkeepingTrialBalanceModel, ExpenseDataModel, ExpenseModel, ExpenseReceiptProposalModel, ExpenseSupplierModel, FiscalYearModel, FixedAssetDepreciationMethod, FixedAssetDepreciationMonthModel, FixedAssetDetailsModel, FixedAssetProposalModel, FixedAssetValueChangeKind, FixedAssetValueChangeModel, InputTaxObjectDetailsModel, InputTaxObjectEnd, InputTaxObjectKind, InputTaxObjectProposalModel, InvoiceModel, InvoiceType, JournalEntryDetailsModel, JournalEntryLineModel, JournalEntryModel, JournalEntryPageModel, JournalEntryReceiptModel, PaginationResult, PostingRuleSetModel, PostingRulesModel, ReceivedInvoiceFindingCode, ReceivedInvoiceSyntax, UstgPaymentKind, VatCase, VatInvoiceCorrectionPreviewModel, VatInvoiceKindsModel, VatInvoiceSaleQuestionModel, VatMethod, VatModel, VatPaymentAccountsModel, VatPurchaseAccountDetailsModel, VatPurchaseAccountKindModel, VatMethodOfferModel, VatMethodPaymentModel, VatMethodPreviewModel, VatNumberCheckDetailsModel, VatNumberResult, VatNumberRule, VatPurchaseKindModel, VatPurchaseQuestionModel, VatQuestionKind, VatQuestionModel, VatRecordModel, VatReplacementModel, VatSaleKindModel, VatSaleNumberModel, VatSaleQuestionModel, VatStatedKindModel, VatStatementProblem, VatUnchargedKindModel, ZIBRI_BOOKKEEPING_ACCOUNT_FIELD, ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD } from 'zibri-contract';

// The books of a small company as the bookkeeping routes of zibri answer them: a closed fiscal year 2025 with a result
// of 950, and an open 2026 with its opening balances, a rent entry and its reversal, and an invoice. The numbers add up
// like the books they stand for, so every report tells the same story. Amounts are decimal strings without trailing
// zeros and days are midnight UTC, as the api writes them. Specs and stories send them through json first, like the
// api does, so the views read their dates as the strings of json.

/**
 * The url the specs and stories have the books at.
 */
export const BOOKKEEPING_BASE_URL: string = '/api/bookkeeping';

/**
 * The tenant whose books the fixtures are.
 */
export const TENANT_ID: string = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';

const START_2026: string = '2026-01-01';
const END_2026: string = '2026-12-31';
const END_2025: string = '2025-12-31';
const RENT_REFERENCE: string = 'L-2026-03';
const OPENING_TEXT: string = 'Opening balances';
const RENT_TEXT: string = 'Rent March';
const REVERSAL_TEXT: string = 'Booked on the wrong account';
const RETAIN_UNTIL: Date = new Date('2036-12-31T23:00:00.000Z');
const MICRO_BALANCE_SHEET_FORM: string = 'hgb.balance-sheet.micro';
const MICRO_INCOME_STATEMENT_FORM: string = 'hgb.income-statement.micro';
const HGB_CORPORATION: string = 'hgb-corporation';
const UG_LEGAL_RESERVE: string = 'ug-legal-reserve';

/**
 * What the accounts of the fixtures hold.
 */
type AccountKey = 'bank' | 'receivables' | 'transit' | 'outputTax' | 'capital' | 'reserve' | 'carriedForward' | 'reserveAllocation'
    | 'rent' | 'oldRent' | 'revenue';

/**
 * The ids of the accounts of the fixtures, by what they hold.
 */
export const ACCOUNT_IDS: Record<AccountKey, string> = {
    bank: '0b6d6a7e-61a4-4c2f-9d0e-5f2b8c1e7a90',
    receivables: '1c7e7b8f-72b5-4d30-8e1f-6a3c9d2f8ba1',
    transit: '2d8f8c90-83c6-4e41-9f20-7b4dae309cb2',
    outputTax: '3e9091a1-94d7-4f52-8031-8c5ebf41adc3',
    capital: '4fa1a2b2-a5e8-4063-9142-9d6fc052bed4',
    reserve: '50b2b3c3-b6f9-4174-a253-ae70d163cfe5',
    carriedForward: '61c3c4d4-c70a-4285-b364-bf81e274d0f6',
    reserveAllocation: '72d4d5e5-d81b-4396-8475-c092f385e107',
    rent: '83e5e6f6-e92c-44a7-9586-d1a30496f218',
    oldRent: '94f6f707-fa3d-45b8-a697-e2b415a70329',
    revenue: 'a507081a-0b4e-46c9-b7a8-f3c526b8143a'
};

/**
 * The ids of the fiscal years of the fixtures.
 */
export const FISCAL_YEAR_IDS: Record<'year2025' | 'year2026', string> = {
    year2025: '6d4e3c1f-7a52-4b6a-9f20-1e7d5c4b3a21',
    year2026: '1e7d5c4b-3a21-4f20-9b6a-8d4e3c1f7a52'
};

/**
 * The ids of the entries of the fixtures.
 */
export const ENTRY_IDS: Record<'opening' | 'rent' | 'rentReversal' | 'invoice' | 'invoiceReversal', string> = {
    opening: 'e0000001-0000-4000-8000-000000000001',
    rent: 'e0000001-0000-4000-8000-000000000002',
    rentReversal: 'e0000001-0000-4000-8000-000000000003',
    invoice: 'e0000001-0000-4000-8000-000000000004',
    invoiceReversal: 'e0000001-0000-4000-8000-000000000005'
};

/**
 * Gets a day of the books, as the api holds it.
 * @param iso - The day, like '2026-03-31'.
 * @returns The day at midnight UTC.
 */
function day(iso: string): Date {
    return new Date(`${iso}T00:00:00.000Z`);
}

/**
 * Creates an open account of the books.
 * @param id - Its id.
 * @param number - Its number.
 * @param name - Its name.
 * @param type - What it holds.
 * @param statementPosition - The position of the statements it is reported in, or null for none.
 * @returns The account.
 */
function createAccount(
    id: string,
    number: string,
    name: string,
    type: BookkeepingAccountType,
    statementPosition: string | null
): BookkeepingAccountModel {
    return { id, tenantId: TENANT_ID, number, name, type, statementPosition, creditStatementPosition: null, closedAt: null };
}

/**
 * The settings of the books: kept in euro, by a UG.
 */
export const SETTINGS: BookkeepingSettingsModel = {
    id: '7a1b2c3d-4e5f-4061-8273-94a5b6c7d8e9',
    tenantId: TENANT_ID,
    currency: 'EUR',
    legalForms: [{ legalForm: 'UG', validFrom: day('2025-01-01') }],
    company: {
        name: 'Acme Software UG (haftungsbeschränkt)',
        seat: 'Berlin',
        registerCourt: 'Amtsgericht Charlottenburg',
        registerNumber: 'HRB 123456 B'
    }
};

const BANK: BookkeepingAccountModel = {
    ...createAccount(ACCOUNT_IDS.bank, '1200', 'Bank', BookkeepingAccountType.ASSET, 'assets.B.IV'),
    creditStatementPosition: 'equity-and-liabilities.C.2'
};
const RECEIVABLES: BookkeepingAccountModel = createAccount(
    ACCOUNT_IDS.receivables,
    '1400',
    'Receivables',
    BookkeepingAccountType.ASSET,
    'assets.B.II.1'
);
const OUTPUT_TAX: BookkeepingAccountModel = {
    ...createAccount(ACCOUNT_IDS.outputTax, '1776', 'Output tax 19 %', BookkeepingAccountType.LIABILITY, 'assets.B.II.4'),
    creditStatementPosition: 'equity-and-liabilities.C.8'
};
const CAPITAL: BookkeepingAccountModel = createAccount(
    ACCOUNT_IDS.capital,
    '2900',
    'Share capital',
    BookkeepingAccountType.EQUITY,
    'equity-and-liabilities.A.I'
);
const CARRIED_FORWARD: BookkeepingAccountModel = createAccount(
    ACCOUNT_IDS.carriedForward,
    '2970',
    'Profit carried forward',
    BookkeepingAccountType.EQUITY,
    'equity-and-liabilities.A.IV'
);
const RENT: BookkeepingAccountModel = createAccount(ACCOUNT_IDS.rent, '4210', 'Rent', BookkeepingAccountType.EXPENSE, 'income-statement.8');
const REVENUE: BookkeepingAccountModel = createAccount(
    ACCOUNT_IDS.revenue,
    '8400',
    'Revenue 19 %',
    BookkeepingAccountType.REVENUE,
    'income-statement.1'
);

/**
 * The accounts of the books, by number, one of them closed and one without a position.
 */
export const ACCOUNTS: BookkeepingAccountModel[] = [
    BANK,
    createAccount(ACCOUNT_IDS.transit, '1360', 'Money in transit', BookkeepingAccountType.ASSET, null),
    RECEIVABLES,
    OUTPUT_TAX,
    createAccount(
        ACCOUNT_IDS.reserveAllocation,
        '2496',
        'Allocation to the legal reserve',
        BookkeepingAccountType.EQUITY,
        'equity-and-liabilities.A.V'
    ),
    CAPITAL,
    createAccount(ACCOUNT_IDS.reserve, '2930', 'Legal reserve', BookkeepingAccountType.EQUITY, 'equity-and-liabilities.A.III.1'),
    CARRIED_FORWARD,
    RENT,
    {
        ...createAccount(ACCOUNT_IDS.oldRent, '4211', 'Rent of the old office', BookkeepingAccountType.EXPENSE, 'income-statement.8'),
        closedAt: new Date('2025-12-31T12:00:00.000Z')
    },
    REVENUE
];

/**
 * What every property of the forms below has, as zibri sends it for a property it gives only a text.
 * @param displayName - The label of the property.
 * @param description - The text below its input.
 * @returns The parts of the property every type has.
 */
function baseProperty<V>(displayName: string, description?: string): BasePropertyDefinition<V> {
    return {
        displayName,
        description,
        required: false,
        display: true,
        readonly: false,
        locked: false,
        omitForCreate: false,
        omitForUpdate: false,
        defaultWidths: [6, 6, 12],
        position: {},
        default: undefined,
        change: undefined
    };
}

/**
 * A text property of the forms below, an option of a dropdown with labels or the id of an account.
 * @param displayName - The label of the property.
 * @param changes - What differs from a plain text property.
 * @returns The property.
 */
function stringProperty(displayName: string, changes: Partial<StringPropertyDefinition> = {}): StringPropertyDefinition {
    return {
        ...baseProperty<string>(displayName),
        type: 'string',
        displayStyle: 'line',
        format: undefined,
        minLength: undefined,
        maxLength: undefined,
        regex: undefined,
        validate: undefined,
        enum: undefined,
        enumLabels: {},
        options: undefined,
        loadOptions: undefined,
        loadOptionsDependsOn: undefined,
        restrictToOptions: false,
        password: false,
        confirmation: false,
        confirmationDisplayName: undefined,
        passwordStrength: false,
        autocomplete: undefined,
        placeholder: undefined,
        ...changes
    };
}

/**
 * A day of the forms below.
 * @param displayName - The label of the property.
 * @param description - The text below its input.
 * @returns The property.
 */
function dayProperty(displayName: string, description: string): DatePropertyDefinition {
    return {
        ...baseProperty<string>(displayName, description),
        type: 'date',
        displayStyle: 'date',
        after: undefined,
        before: undefined,
        filter: undefined,
        times: undefined,
        minTime: undefined,
        maxTime: undefined
    };
}

const AVERAGE_EMPLOYEES: NumberPropertyDefinition = {
    ...baseProperty<number>('Average number of employees', 'During the fiscal year, like 2.5, for the size class of a corporation'),
    type: 'number',
    displayStyle: 'line',
    format: 'number',
    min: 0,
    max: undefined,
    step: undefined,
    formatValue: undefined,
    enum: undefined,
    enumLabels: {},
    options: undefined,
    loadOptions: undefined,
    loadOptionsDependsOn: undefined,
    placeholder: undefined
};

/**
 * An amount of a notice of the tax office, as zibri sends it for a number of at least 0.
 * @param displayName - The label of the property.
 * @returns The property.
 */
function assessedProperty(displayName: string): NumberPropertyDefinition {
    return {
        ...AVERAGE_EMPLOYEES,
        ...baseProperty<number>(displayName, 'As the notice states it for the year, before the prepayments are deducted'),
        required: true
    };
}

/**
 * The form of the notice of the corporate income tax, `assessment` of the obligation `tax-return` of `kstg`, as zibri
 * answers it.
 */
export const KSTG_ASSESSMENT_FORM: EntityDefinition = {
    name: 'KstgAssessment',
    validate: [],
    properties: [
        { key: 'corporateTax', definition: assessedProperty('Corporate income tax assessed') },
        { key: 'solidaritySurcharge', definition: assessedProperty('Solidarity surcharge assessed') }
    ]
};

const STATUS_BEFORE: Record<string, string> = {
    FOUNDED: 'Founded in this fiscal year',
    MICRO: 'Existed before as a micro corporation',
    SMALL: 'Existed before as a small corporation',
    MEDIUM: 'Existed before as a medium-sized corporation',
    LARGE: 'Existed before as a large corporation'
};

/**
 * The forms of the conformances of the books as the api answers them: the values of a corporation of the HGB and the
 * accounts of the legal reserve of a UG.
 */
export const CONFORMANCE_FORMS: BookkeepingConformanceFormModel[] = [
    {
        conformance: HGB_CORPORATION,
        fiscalYearValues: {
            name: 'HgbCorporationFiscalYearValues',
            validate: [],
            properties: [
                { key: 'averageEmployees', definition: AVERAGE_EMPLOYEES },
                {
                    key: 'before',
                    definition: stringProperty('Before this fiscal year', {
                        description: 'What the company was on the balance sheet date before the first fiscal year of the books',
                        displayStyle: 'dropdown',
                        enum: Object.fromEntries(Object.keys(STATUS_BEFORE).map(status => [status, status])),
                        enumLabels: STATUS_BEFORE
                    })
                }
            ]
        },
        postingRuleAccounts: null
    },
    {
        conformance: UG_LEGAL_RESERVE,
        fiscalYearValues: null,
        postingRuleAccounts: {
            name: 'UgLegalReservePostingRuleAccounts',
            validate: [],
            properties: [
                { key: 'legalReserveAccountId', definition: stringProperty('Legal reserve', { format: 'uuid' }) },
                { key: 'reserveAllocationAccountId', definition: stringProperty('Allocation to the legal reserve', { format: 'uuid' }) }
            ]
        }
    }
];

/**
 * The form of the corporate income tax as zibri answers it, with a list of accounts beside one account.
 */
export const KSTG_CONFORMANCE_FORM: BookkeepingConformanceFormModel = {
    conformance: 'kstg',
    fiscalYearValues: null,
    postingRuleAccounts: {
        name: 'KstgPostingRuleAccounts',
        validate: [],
        properties: [
            { key: 'corporateTaxAccountId', definition: stringProperty('Corporate income tax', { format: 'uuid' }) },
            {
                key: 'nonDeductibleAccountIds',
                definition: {
                    ...baseProperty<unknown[]>('Expenses not deductible'),
                    type: 'array',
                    allowDuplicates: false,
                    minItems: undefined,
                    maxItems: undefined,
                    summary: undefined,
                    items: {
                        type: 'string',
                        displayStyle: 'chips',
                        minLength: undefined,
                        maxLength: undefined,
                        regex: undefined,
                        enum: undefined,
                        enumLabels: {},
                        options: undefined,
                        loadOptions: undefined,
                        loadOptionsDependsOn: undefined,
                        restrictToOptions: false
                    }
                }
            }
        ]
    }
};

/**
 * The form of the law on the VAT as zibri answers it for a company in its first year: what its returns depend on, and the
 * accounts of their payments.
 */
export const USTG_CONFORMANCE_FORM: BookkeepingConformanceFormModel = {
    conformance: 'ustg',
    fiscalYearValues: {
        name: 'UstgFiscalYearValues',
        validate: [],
        properties: [
            {
                key: 'startedOn',
                definition: dayProperty(
                    'Start of the business',
                    'The day the company took up its business, also by preparing it, such as buying the first things for it. For a shelf company the '
                    + 'day it took up a business of its own, and for the shell of an earlier company the day it was taken over. A company files its '
                    + 'returns every month in its first two calendar years'
                )
            },
            {
                key: 'extraMonthFrom',
                definition: dayProperty(
                    'One more month from',
                    'Any day of the first month whose return is due one month later, as applied for with the tax office (Dauerfristverlängerung). It '
                    + 'counts as granted while the tax office does not refuse it, and goes on every year, so leave it empty when a fiscal year before '
                    + 'says it'
                )
            }
        ]
    },
    postingRuleAccounts: {
        name: 'UstgPostingRuleAccounts',
        validate: [],
        properties: [
            {
                key: 'prepaymentAccountId',
                definition: stringProperty('Advance payments of the VAT', {
                    description: 'What is paid to the tax office for the advance returns, and what it pays back. A payment of a filed return is '
                        + 'suggested on it',
                    format: 'uuid'
                })
            },
            {
                key: 'specialPrepaymentAccountId',
                definition: stringProperty('Special prepayment of the VAT', {
                    description: 'What is paid once a year for having one more month for each return (Dauerfristverlängerung)',
                    format: 'uuid'
                })
            },
            {
                key: 'settlementAccountId',
                definition: stringProperty('VAT left at the closing', {
                    description: 'What you still owe the tax office at the end of the fiscal year, or get back. The closing moves all VAT to this '
                        + 'account',
                    format: 'uuid'
                })
            },
            {
                key: 'buyerVat19AccountId',
                definition: stringProperty('VAT owed as the buyer, 19 %', {
                    description: 'VAT of 19 % that you owe instead of the supplier, such as for software from abroad (§ 13b UStG)',
                    format: 'uuid'
                })
            },
            {
                key: 'buyerInputTax19AccountId',
                definition: stringProperty('Input tax of what you owe as the buyer, 19 %', {
                    description: 'The same VAT of 19 %, deducted in the same return',
                    format: 'uuid'
                })
            },
            {
                key: 'buyerVat7AccountId',
                definition: stringProperty('VAT owed as the buyer, 7 %', {
                    description: 'VAT of 7 % that you owe instead of the supplier, such as for a digital book from abroad',
                    format: 'uuid'
                })
            },
            {
                key: 'buyerInputTax7AccountId',
                definition: stringProperty('Input tax of what you owe as the buyer, 7 %', {
                    description: 'The same VAT of 7 %, deducted in the same return',
                    format: 'uuid'
                })
            },
            {
                key: 'euGoodsVat19AccountId',
                definition: stringProperty('VAT of goods from the EU, 19 %', {
                    description: 'VAT of 19 % that you owe for goods from another EU country (§ 1a UStG)',
                    format: 'uuid'
                })
            },
            {
                key: 'euGoodsInputTax19AccountId',
                definition: stringProperty('Input tax of goods from the EU, 19 %', {
                    description: 'The same VAT of 19 %, deducted in the same return',
                    format: 'uuid'
                })
            },
            {
                key: 'euGoodsVat7AccountId',
                definition: stringProperty('VAT of goods from the EU, 7 %', {
                    description: 'VAT of 7 % that you owe for goods from another EU country, such as for books',
                    format: 'uuid'
                })
            },
            {
                key: 'euGoodsInputTax7AccountId',
                definition: stringProperty('Input tax of goods from the EU, 7 %', {
                    description: 'The same VAT of 7 %, deducted in the same return',
                    format: 'uuid'
                })
            },
            {
                key: 'importVatAccountId',
                definition: stringProperty('Import VAT', {
                    description: 'The VAT that customs charges for goods from outside the EU (Einfuhrumsatzsteuer), which you deduct',
                    format: 'uuid'
                })
            },
            {
                key: 'declaredElsewhereAccountIds',
                definition: {
                    ...baseProperty<unknown[]>('VAT declared elsewhere'),
                    description: 'VAT that no advance return states, such as that of other EU countries, declared through the One-Stop-Shop',
                    type: 'array',
                    allowDuplicates: false,
                    minItems: undefined,
                    maxItems: undefined,
                    summary: undefined,
                    items: {
                        type: 'string',
                        displayStyle: 'chips',
                        minLength: undefined,
                        maxLength: undefined,
                        regex: undefined,
                        enum: undefined,
                        enumLabels: {},
                        options: undefined,
                        loadOptions: undefined,
                        loadOptionsDependsOn: undefined,
                        restrictToOptions: false
                    }
                }
            }
        ]
    }
};

/**
 * The form of a conformance of the api of its own that asks the fiscal year for a journal entry, as zibri answers a
 * property with the component `ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD`.
 */
export const ENTRY_CONFORMANCE_FORM: BookkeepingConformanceFormModel = {
    conformance: 'claim-waivers',
    fiscalYearValues: {
        name: 'ClaimWaiverFiscalYearValues',
        validate: [],
        properties: [{
            key: 'waivedEntryId',
            definition: {
                ...baseProperty<string>('Entry of the waiver'),
                type: 'custom',
                component: ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD,
                data: undefined,
                isEqual: undefined
            }
        }]
    },
    postingRuleAccounts: null
};

/**
 * The form of a conformance of the api of its own that asks the fiscal year for an account, as zibri answers a property with
 * the component `ZIBRI_BOOKKEEPING_ACCOUNT_FIELD`.
 */
export const ACCOUNT_CONFORMANCE_FORM: BookkeepingConformanceFormModel = {
    conformance: 'rent-check',
    fiscalYearValues: {
        name: 'RentCheckFiscalYearValues',
        validate: [],
        properties: [{
            key: 'rentAccountId',
            definition: {
                ...baseProperty<string>('Account of the rent'),
                type: 'custom',
                component: ZIBRI_BOOKKEEPING_ACCOUNT_FIELD,
                data: { statementPositions: ['income-statement.8'] },
                isEqual: undefined
            }
        }]
    },
    postingRuleAccounts: null
};

/**
 * The form of the corporate income tax asking the fiscal year for what the claims the shareholders waived were worth,
 * as zibri answers it: a list of rows, each with the journal entry of the waiver and the worth.
 */
export const WAIVER_CONFORMANCE_FORM: BookkeepingConformanceFormModel = {
    conformance: 'kstg',
    fiscalYearValues: {
        name: 'KstgFiscalYearValues',
        validate: [],
        properties: [{
            key: 'claimWaivers',
            definition: {
                ...baseProperty<unknown[]>('Claims the shareholders waived'),
                type: 'array',
                allowDuplicates: false,
                minItems: undefined,
                maxItems: undefined,
                summary: undefined,
                items: {
                    type: 'object',
                    displayStyle: 'rows',
                    divided: true,
                    cls: {
                        name: 'KstgClaimWaiver',
                        validate: [],
                        properties: [
                            {
                                key: 'entryId',
                                definition: {
                                    ...baseProperty<string>('Entry of the waiver'),
                                    type: 'custom',
                                    component: ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD,
                                    data: undefined,
                                    isEqual: undefined
                                }
                            },
                            { key: 'worth', definition: { ...AVERAGE_EMPLOYEES, displayName: 'Worth of the claim', description: undefined } }
                        ]
                    },
                    columns: undefined,
                    addLabel: 'Add a waiver',
                    addTitle: undefined,
                    editTitle: undefined
                }
            }
        }]
    },
    postingRuleAccounts: null
};

/**
 * The form of the accruals asking the fiscal year how what an entry books was done, as zibri answers it: a list of rows,
 * each with an entry, which can be of another fiscal year, and an amount.
 */
export const PERFORMANCE_CONFORMANCE_FORM: BookkeepingConformanceFormModel = {
    conformance: 'hgb-accruals',
    fiscalYearValues: {
        name: 'HgbAccrualFiscalYearValues',
        validate: [],
        properties: [{
            key: 'performances',
            definition: {
                ...baseProperty<unknown[]>('How it was done'),
                type: 'array',
                allowDuplicates: false,
                minItems: undefined,
                maxItems: undefined,
                summary: undefined,
                items: {
                    type: 'object',
                    displayStyle: 'rows',
                    divided: true,
                    cls: {
                        name: 'HgbPerformance',
                        validate: [],
                        properties: [
                            {
                                key: 'entryId',
                                definition: {
                                    ...baseProperty<string>('Entry'),
                                    type: 'custom',
                                    component: ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD,
                                    data: { everyFiscalYear: true },
                                    isEqual: undefined
                                }
                            },
                            { key: 'performedAmount', definition: { ...AVERAGE_EMPLOYEES, displayName: 'Done by the end', description: undefined } }
                        ]
                    },
                    columns: undefined,
                    addLabel: 'Add a service',
                    addTitle: undefined,
                    editTitle: undefined
                }
            }
        }]
    },
    postingRuleAccounts: null
};

/**
 * The form of the corporate income tax asking the posting rules for the accounts the pensions of each commitment to a
 * shareholder-manager are paid from, as zibri answers it: a list of rows, each with an account and the commitment.
 */
export const PENSION_ACCOUNT_CONFORMANCE_FORM: BookkeepingConformanceFormModel = {
    conformance: 'kstg',
    fiscalYearValues: null,
    postingRuleAccounts: {
        name: 'KstgPostingRuleAccounts',
        validate: [],
        properties: [{
            key: 'shareholderPensionPaymentAccounts',
            definition: {
                ...baseProperty<unknown[]>('Pensions paid'),
                type: 'array',
                allowDuplicates: false,
                minItems: undefined,
                maxItems: undefined,
                summary: undefined,
                items: {
                    type: 'object',
                    displayStyle: 'rows',
                    divided: true,
                    cls: {
                        name: 'KstgPensionPaymentAccount',
                        validate: [],
                        properties: [
                            { key: 'accountId', definition: stringProperty('Account', { format: 'uuid' }) },
                            { key: 'commitmentKey', definition: stringProperty('Commitment') }
                        ]
                    },
                    columns: undefined,
                    addLabel: 'Add',
                    addTitle: undefined,
                    editTitle: undefined
                }
            }
        }]
    }
};

/**
 * The closed fiscal year 2025, the first of the books.
 */
export const FISCAL_YEAR_2025: FiscalYearModel = {
    id: FISCAL_YEAR_IDS.year2025,
    tenantId: TENANT_ID,
    start: day('2025-01-01'),
    end: day(END_2025),
    closedAt: new Date('2026-02-15T10:00:00.000Z'),
    conformances: null,
    conformanceValues: { [HGB_CORPORATION]: { averageEmployees: 1, before: 'FOUNDED' } },
    balanceSheetNote: 'Haftungsverhältnisse nach § 268 Abs. 7 HGB bestehen nicht.',
    lastSequence: 3,
    reopenings: 0
};

/**
 * The open fiscal year 2026.
 */
export const FISCAL_YEAR_2026: FiscalYearModel = {
    id: FISCAL_YEAR_IDS.year2026,
    tenantId: TENANT_ID,
    start: day(START_2026),
    end: day(END_2026),
    closedAt: null,
    conformances: null,
    conformanceValues: null,
    balanceSheetNote: null,
    lastSequence: 4,
    reopenings: 0
};

/**
 * The fiscal years, the earliest first, as the api answers them.
 */
export const FISCAL_YEARS: FiscalYearModel[] = [FISCAL_YEAR_2025, FISCAL_YEAR_2026];

/**
 * What a line of an entry of the fixtures books.
 */
type LineData = [accountId: string, side: 'debit' | 'credit', amount: string];

let lineCount: number = 0;

/**
 * Creates a line of an entry of 2026, the next of the chain of the lines.
 * @param entryId - The id of the entry.
 * @param line - The account, the side and the amount of the line.
 * @param line."0" - The id of the account.
 * @param line."1" - The side the amount is on.
 * @param line."2" - The amount.
 * @returns The line.
 */
function createLine(entryId: string, [accountId, side, amount]: LineData): JournalEntryLineModel {
    lineCount++;
    return {
        id: `line-${lineCount}`,
        tenantId: TENANT_ID,
        chainSequence: 100 + lineCount,
        chainHash: `hash-line-${lineCount}`,
        retainUntil: RETAIN_UNTIL,
        archivedFiles: [],
        entryId,
        fiscalYearId: FISCAL_YEAR_IDS.year2026,
        accountId,
        debit: side === 'debit' ? amount : null,
        credit: side === 'credit' ? amount : null
    };
}

/**
 * Creates an entry of 2026 posted by hand, with its lines.
 * @param id - Its id.
 * @param sequence - Its number in the fiscal year.
 * @param postingDate - The day it is booked on, which is the day of its document as well, like '2026-03-01'.
 * @param text - What it books.
 * @param lines - Its lines.
 * @param entry - What it has beside, like the entry it reverses.
 * @returns The entry with its lines.
 */
function createEntry(
    id: string,
    sequence: number,
    postingDate: string,
    text: string,
    lines: LineData[],
    entry: Partial<JournalEntryModel> = {}
): JournalEntryDetailsModel {
    return {
        entry: {
            id,
            tenantId: TENANT_ID,
            chainSequence: 40 + sequence,
            chainHash: `hash-${id}`,
            retainUntil: RETAIN_UNTIL,
            archivedFiles: [],
            fiscalYearId: FISCAL_YEAR_IDS.year2026,
            sequence,
            documentDate: day(postingDate),
            postingDate: day(postingDate),
            documentReference: null,
            text,
            createdBy: 'user-1',
            reversesEntryId: null,
            sourceType: null,
            sourceId: null,
            postedAt: new Date(`${postingDate}T09:30:00.000Z`),
            ...entry
        },
        lines: lines.map(line => createLine(id, line)),
        reversedByEntryId: null
    };
}

/**
 * The entries of 2026: the opening balances, the rent of March, its reversal and an invoice.
 */
export const ENTRIES: JournalEntryDetailsModel[] = [
    createEntry(ENTRY_IDS.opening, 1, START_2026, OPENING_TEXT, [
        [ACCOUNT_IDS.bank, 'debit', '13450'],
        [ACCOUNT_IDS.capital, 'credit', '12500'],
        [ACCOUNT_IDS.carriedForward, 'credit', '950']
    ], { createdBy: null, sourceType: 'bookkeeping.opening', sourceId: FISCAL_YEAR_IDS.year2025 }),
    {
        ...createEntry(ENTRY_IDS.rent, 2, '2026-03-01', RENT_TEXT, [
            [ACCOUNT_IDS.rent, 'debit', '1200'],
            [ACCOUNT_IDS.bank, 'credit', '1200']
        ], { documentReference: RENT_REFERENCE }),
        reversedByEntryId: ENTRY_IDS.rentReversal
    },
    createEntry(ENTRY_IDS.rentReversal, 3, '2026-03-05', REVERSAL_TEXT, [
        [ACCOUNT_IDS.bank, 'debit', '1200'],
        [ACCOUNT_IDS.rent, 'credit', '1200']
    ], { documentReference: RENT_REFERENCE, reversesEntryId: ENTRY_IDS.rent }),
    createEntry(ENTRY_IDS.invoice, 4, '2026-03-10', 'Invoice RE-2026-0001 to Example Ltd.', [
        [ACCOUNT_IDS.receivables, 'debit', '1190'],
        [ACCOUNT_IDS.revenue, 'credit', '1000'],
        [ACCOUNT_IDS.outputTax, 'credit', '190']
    ], { documentReference: 'RE-2026-0001', documentDate: day('2026-03-09'), sourceType: 'invoicing.invoice', sourceId: 'invoice-1' })
];

/**
 * The entries of 2026 as one page of `GET /entries`, with the sums of their lines.
 */
export const ENTRY_PAGE_2026: JournalEntryPageModel = { items: ENTRIES, totalAmount: ENTRIES.length, debit: '17040', credit: '17040' };

/**
 * The order of a customer abroad, a receipt that doesn't prove that the goods arrived.
 */
export const ORDER_RECEIPT: JournalEntryReceiptModel = {
    id: '5c4b3a29-1807-4f6e-9d5c-4b3a29180701',
    name: 'bestellung.pdf',
    mimeType: 'application/pdf',
    uploadedAt: '2026-03-13T09:00:00.000Z',
    isDeliveryProof: false
};

/**
 * The confirmation of that customer that the goods arrived.
 */
export const DELIVERY_PROOF: JournalEntryReceiptModel = {
    ...ORDER_RECEIPT,
    id: '5c4b3a29-1807-4f6e-9d5c-4b3a29180702',
    name: 'gelangensbestaetigung.pdf',
    isDeliveryProof: true
};

/**
 * Creates the entries of 2026 of an api that keeps the receipts of entries, whose invoice is of goods that went to
 * another EU country.
 * @param receipts - The receipts of the invoice.
 * @param record - What the VAT record of the invoice has instead, like a negative net.
 * @param reversedByEntryId - The entry that reverses the invoice, if any.
 * @returns The page.
 */
export function createGoodsAbroadPage(
    receipts: JournalEntryReceiptModel[],
    record: Partial<VatRecordModel> = {},
    reversedByEntryId: string | null = null
): JournalEntryPageModel {
    const vatRecord: VatRecordModel = {
        id: 'b0000001-0000-4000-8000-000000000099',
        tenantId: TENANT_ID,
        chainSequence: 1,
        chainHash: 'hash-vat-record',
        retainUntil: RETAIN_UNTIL,
        archivedFiles: [],
        entryId: ENTRY_IDS.invoice,
        case: VatCase.UNCHARGED,
        kind: 'GOODS_TO_EU',
        net: '1000',
        tax: '0',
        vatNumber: 'ATU12345678',
        owedOn: day('2026-03-10'),
        writtenOff: false,
        receivedUntaxed: false,
        ...record
    };
    return {
        ...ENTRY_PAGE_2026,
        items: ENTRIES.map(details => details.entry.id === ENTRY_IDS.invoice
            ? { ...details, receipts, vatRecords: [vatRecord], reversedByEntryId }
            : { ...details, receipts: [] })
    };
}

/**
 * The reversal of the invoice, as the api answers reversing it.
 */
export const INVOICE_REVERSAL: JournalEntryDetailsModel = createEntry(ENTRY_IDS.invoiceReversal, 5, '2026-03-12', 'Wrong customer', [
    [ACCOUNT_IDS.receivables, 'credit', '1190'],
    [ACCOUNT_IDS.revenue, 'debit', '1000'],
    [ACCOUNT_IDS.outputTax, 'debit', '190']
], { documentReference: 'RE-2026-0001', reversesEntryId: ENTRY_IDS.invoice });

/**
 * Creates a line of the ledger of 2026.
 * @param entryId - The id of its entry.
 * @param sequence - The number of its entry.
 * @param postingDate - The day it is booked on, which is the day of its document as well.
 * @param text - What its entry books.
 * @param amounts - Its document, its amount and the balance after it.
 * @returns The line of the ledger.
 */
function createLedgerLine(
    entryId: string,
    sequence: number,
    postingDate: string,
    text: string,
    amounts: Pick<BookkeepingLedgerLineModel, 'documentReference' | 'debit' | 'credit' | 'balance'>
): BookkeepingLedgerLineModel {
    return {
        entryId,
        fiscalYearId: FISCAL_YEAR_IDS.year2026,
        sequence,
        postingDate: day(postingDate),
        documentDate: day(postingDate),
        text,
        ...amounts
    };
}

/**
 * The ledger of the bank account in 2026.
 */
export const BANK_LEDGER_2026: BookkeepingLedgerReportModel = {
    account: BANK,
    from: day(START_2026),
    until: day(END_2026),
    openingBalance: '0',
    lines: [
        createLedgerLine(ENTRY_IDS.opening, 1, START_2026, OPENING_TEXT, {
            documentReference: null,
            debit: '13450',
            credit: null,
            balance: '13450'
        }),
        createLedgerLine(ENTRY_IDS.rent, 2, '2026-03-01', RENT_TEXT, {
            documentReference: RENT_REFERENCE,
            debit: null,
            credit: '1200',
            balance: '12250'
        }),
        createLedgerLine(ENTRY_IDS.rentReversal, 3, '2026-03-05', REVERSAL_TEXT, {
            documentReference: RENT_REFERENCE,
            debit: '1200',
            credit: null,
            balance: '13450'
        })
    ],
    debit: '14650',
    credit: '1200',
    closingBalance: '13450'
};

/**
 * The trial balance of 2026.
 */
export const TRIAL_BALANCE_2026: BookkeepingTrialBalanceModel = {
    fiscalYearId: FISCAL_YEAR_IDS.year2026,
    start: day(START_2026),
    until: day(END_2026),
    rows: [
        { account: BANK, debit: '14650', credit: '1200', balance: '13450' },
        { account: RECEIVABLES, debit: '1190', credit: '0', balance: '1190' },
        { account: OUTPUT_TAX, debit: '0', credit: '190', balance: '-190' },
        { account: CAPITAL, debit: '0', credit: '12500', balance: '-12500' },
        { account: CARRIED_FORWARD, debit: '0', credit: '950', balance: '-950' },
        { account: RENT, debit: '1200', credit: '1200', balance: '0' },
        { account: REVENUE, debit: '0', credit: '1000', balance: '-1000' }
    ],
    debit: '17040',
    credit: '17040',
    debitBalances: '14640',
    creditBalances: '14640'
};

/**
 * Creates a position of a statement at the top or one below it.
 * @param id - Its id.
 * @param parentId - The id of the position it is below, or null for one at the top.
 * @param label - What it is called.
 * @param amounts - Its amount and the one of the year before.
 * @param amounts."0" - Its amount.
 * @param amounts."1" - Its amount of the year before.
 * @param accounts - The accounts it holds.
 * @returns The position.
 */
function createPosition(
    id: string,
    parentId: string | null,
    label: string,
    [amount, previousAmount]: [string, string],
    accounts: BookkeepingAccountAmountModel[] = []
): BookkeepingStatementPositionModel {
    return { id, parentId, depth: parentId == undefined ? 0 : 1, label, amount, previousAmount, accounts };
}

/**
 * Gets what an account adds to a position.
 * @param account - The account.
 * @param amount - What it adds.
 * @returns The amount of the account.
 */
function getAmount(account: BookkeepingAccountModel, amount: string): BookkeepingAccountAmountModel {
    return { accountId: account.id, number: account.number, name: account.name, amount };
}

const ZERO: [string, string] = ['0', '0'];
const ASSETS: string = 'assets';
const EQUITY_AND_LIABILITIES: string = 'equity-and-liabilities';

/**
 * The balance sheet of 2026 in the shortened form of a micro corporation, with the figures of 2025.
 */
export const BALANCE_SHEET_2026: BookkeepingStatementModel = {
    fiscalYearId: FISCAL_YEAR_IDS.year2026,
    start: day(START_2026),
    end: day(END_2026),
    previousFiscalYearId: FISCAL_YEAR_IDS.year2025,
    previousEnd: day(END_2025),
    closed: false,
    type: BookkeepingStatementType.BALANCE_SHEET,
    form: MICRO_BALANCE_SHEET_FORM,
    label: 'Balance sheet',
    positions: [
        createPosition(ASSETS, null, 'Assets', ['14640', '13450']),
        createPosition(`${ASSETS}.A`, ASSETS, 'Fixed assets', ZERO),
        createPosition(
            `${ASSETS}.B`,
            ASSETS,
            'Current assets',
            ['14640', '13450'],
            [getAmount(RECEIVABLES, '1190'), getAmount(BANK, '13450')]
        ),
        createPosition(`${ASSETS}.C`, ASSETS, 'Prepaid expenses', ZERO),
        createPosition(`${ASSETS}.D`, ASSETS, 'Deferred tax assets', ZERO),
        createPosition(`${ASSETS}.E`, ASSETS, 'Excess of plan assets over pension liabilities', ZERO),
        createPosition(EQUITY_AND_LIABILITIES, null, 'Equity and liabilities', ['14640', '13450']),
        createPosition(
            `${EQUITY_AND_LIABILITIES}.A`,
            EQUITY_AND_LIABILITIES,
            'Equity',
            ['14450', '13450'],
            [getAmount(CAPITAL, '12500'), getAmount(CARRIED_FORWARD, '950')]
        ),
        createPosition(`${EQUITY_AND_LIABILITIES}.B`, EQUITY_AND_LIABILITIES, 'Provisions', ZERO),
        createPosition(`${EQUITY_AND_LIABILITIES}.C`, EQUITY_AND_LIABILITIES, 'Liabilities', ['190', '0'], [getAmount(OUTPUT_TAX, '190')]),
        createPosition(`${EQUITY_AND_LIABILITIES}.D`, EQUITY_AND_LIABILITIES, 'Deferred income', ZERO),
        createPosition(`${EQUITY_AND_LIABILITIES}.E`, EQUITY_AND_LIABILITIES, 'Deferred tax liabilities', ZERO)
    ],
    unmapped: [],
    result: '1000'
};

/**
 * The balance sheet of 2026 with a balance on the money in transit, an account without a position.
 */
export const BALANCE_SHEET_WITH_UNMAPPED: BookkeepingStatementModel = {
    ...BALANCE_SHEET_2026,
    unmapped: [{ accountId: ACCOUNT_IDS.transit, number: '1360', name: 'Money in transit', amount: '120' }]
};

/**
 * The income statement of 2026 in the shortened form of a micro corporation, with the figures of 2025.
 */
export const INCOME_STATEMENT_2026: BookkeepingStatementModel = {
    fiscalYearId: FISCAL_YEAR_IDS.year2026,
    start: day(START_2026),
    end: day(END_2026),
    previousFiscalYearId: FISCAL_YEAR_IDS.year2025,
    previousEnd: day(END_2025),
    closed: false,
    type: BookkeepingStatementType.INCOME_STATEMENT,
    form: MICRO_INCOME_STATEMENT_FORM,
    label: 'Income statement',
    positions: [
        createPosition('micro-income-statement.1', null, 'Revenue', ['1000', '2000'], [getAmount(REVENUE, '1000')]),
        createPosition('micro-income-statement.2', null, 'Other income', ZERO),
        createPosition('micro-income-statement.3', null, 'Cost of materials', ZERO),
        createPosition('micro-income-statement.4', null, 'Personnel expenses', ZERO),
        createPosition('micro-income-statement.5', null, 'Depreciation and amortization', ZERO),
        createPosition('micro-income-statement.6', null, 'Other expenses', ['0', '-1050'], [getAmount(RENT, '0')]),
        createPosition('micro-income-statement.7', null, 'Taxes', ZERO),
        createPosition('micro-income-statement.8', null, 'Net income or net loss for the year', ['1000', '950'])
    ],
    unmapped: [],
    result: '1000'
};

/**
 * The forms the statements of 2026 can be shown in, with the shortened ones of a micro corporation applying.
 */
export const STATEMENT_FORMS_2026: BookkeepingStatementFormChoicesModel = {
    fiscalYearId: FISCAL_YEAR_IDS.year2026,
    balanceSheet: {
        applies: MICRO_BALANCE_SHEET_FORM,
        forms: [
            { id: 'hgb.balance-sheet', name: 'Balance sheet (§ 266 HGB)' },
            { id: 'hgb.balance-sheet.small', name: 'Shortened balance sheet of a small corporation (§ 266 (1) sentence 3 HGB)' },
            { id: MICRO_BALANCE_SHEET_FORM, name: 'Shortened balance sheet of a micro corporation (§ 266 (1) sentence 4 HGB)' }
        ]
    },
    incomeStatement: {
        applies: MICRO_INCOME_STATEMENT_FORM,
        forms: [
            { id: 'hgb.income-statement', name: 'Income statement by the nature of expense method (§ 275 (2) HGB)' },
            { id: MICRO_INCOME_STATEMENT_FORM, name: 'Shortened income statement of a micro corporation (§ 275 (5) HGB)' }
        ]
    }
};

/**
 * The entry the legal reserve of a UG proposes before 2026 is closed: a quarter of its net income.
 */
export const LEGAL_RESERVE_PROPOSAL: BookkeepingClosingProposalModel = {
    conformance: 'ug-legal-reserve',
    entry: {
        documentDate: day(END_2026),
        postingDate: day(END_2026),
        documentReference: null,
        text: 'Allocation to the legal reserve § 5a (3) GmbHG',
        lines: [{ accountId: ACCOUNT_IDS.reserveAllocation, debit: '250' }, { accountId: ACCOUNT_IDS.reserve, credit: '250' }]
    }
};

/**
 * The ids of the expenses of the fixtures, and of the receipt of the draft.
 */
export const EXPENSE_IDS: Record<'draft' | 'recorded' | 'corrected' | 'correction' | 'receipt' | 'laptop' | 'phone' | 'hosting' | 'license' | 'longHosting' | 'taxedForeign', string> = {
    draft: 'c0000001-0000-4000-8000-000000000001',
    recorded: 'c0000001-0000-4000-8000-000000000002',
    corrected: 'c0000001-0000-4000-8000-000000000003',
    correction: 'c0000001-0000-4000-8000-000000000004',
    receipt: 'c0000001-0000-4000-8000-000000000005',
    laptop: 'c0000001-0000-4000-8000-000000000006',
    phone: 'c0000001-0000-4000-8000-000000000007',
    hosting: 'c0000001-0000-4000-8000-000000000008',
    license: 'c0000001-0000-4000-8000-000000000009',
    longHosting: 'c0000001-0000-4000-8000-000000000010',
    taxedForeign: 'c0000001-0000-4000-8000-000000000011'
};

/**
 * The rent of April, a draft with its receipt.
 */
export const DRAFT_EXPENSE: ExpenseModel = {
    id: EXPENSE_IDS.draft,
    tenantId: TENANT_ID,
    supplier: { name: 'Example Offices Ltd.', address: '1 Example Street\n12345 Example Town', vatId: 'DE123456789' },
    documentNumber: 'EO-2026-04',
    documentDate: day('2026-04-01'),
    dueDate: day('2026-04-15'),
    performanceStart: day('2026-04-01'),
    performanceEnd: day('2026-04-30'),
    totals: [{ rate: 19, net: '1000', tax: '190' }],
    currency: 'EUR',
    accountId: ACCOUNT_IDS.rent,
    receiptId: EXPENSE_IDS.receipt,
    receiptFile: { name: 'invoice-eo-2026-04.pdf', mimeType: 'application/pdf', size: 48_213, url: null },
    recordedAt: null,
    postedEntryId: null,
    correctsExpenseId: null,
    correctedByExpenseId: null
};

/**
 * Paper and a book, recorded, with two rates and no receipt.
 */
export const RECORDED_EXPENSE: ExpenseModel = {
    id: EXPENSE_IDS.recorded,
    tenantId: TENANT_ID,
    supplier: { name: 'Sample Stationery Inc.', address: null, vatId: null },
    documentNumber: 'SS-118',
    documentDate: day('2026-03-20'),
    dueDate: null,
    performanceStart: day('2026-03-18'),
    performanceEnd: day('2026-03-18'),
    totals: [{ rate: 19, net: '100', tax: '19' }, { rate: 7, net: '20', tax: '1.4' }],
    currency: 'EUR',
    accountId: ACCOUNT_IDS.rent,
    receiptId: null,
    recordedAt: new Date('2026-03-21T09:30:00.000Z'),
    postedEntryId: 'e0000001-0000-4000-8000-000000000006',
    correctsExpenseId: null,
    correctedByExpenseId: null
};

/**
 * The phone bill of a quarter with its receipt, whose period nobody entered.
 */
export const PHONE_EXPENSE: ExpenseModel = {
    ...RECORDED_EXPENSE,
    id: EXPENSE_IDS.phone,
    supplier: { name: 'Sample Telecom Ltd.', address: null, vatId: null },
    documentNumber: 'ST-2026-77',
    documentDate: day('2026-04-02'),
    performanceStart: null,
    performanceEnd: null,
    totals: [{ rate: 19, net: '300', tax: '57' }],
    receiptId: EXPENSE_IDS.receipt,
    recordedAt: new Date('2026-04-03T08:00:00.000Z'),
    postedEntryId: 'e0000001-0000-4000-8000-000000000009'
};

/**
 * The hosting company from Ireland as the app keeps it, which bills without VAT.
 */
export const HOSTING_SUPPLIER: ExpenseSupplierModel = {
    name: 'Example Hosting Ltd.',
    address: '3 Sample Quay\nDublin',
    vatId: 'IE1234567T'
};

/**
 * The id of the hosting company in the supplier table of an app.
 */
export const HOSTING_SUPPLIER_ID: string = 'd0000001-0000-4000-8000-000000000002';

/**
 * The hosting of March, a service from Ireland whose VAT the company owes itself.
 */
export const HOSTING_EXPENSE: ExpenseModel = {
    ...RECORDED_EXPENSE,
    id: EXPENSE_IDS.hosting,
    supplier: { ...HOSTING_SUPPLIER, countryId: 'IE' },
    supplierId: HOSTING_SUPPLIER_ID,
    documentNumber: 'EH-2026-03',
    documentDate: day('2026-03-31'),
    performanceStart: day('2026-03-01'),
    performanceEnd: day('2026-03-31'),
    totals: [{ rate: 0, net: '49', tax: '0', vatKind: 'EU_SERVICE', owedRate: 19 }],
    recordedAt: new Date('2026-04-01T08:00:00.000Z'),
    postedEntryId: 'e0000001-0000-4000-8000-000000000010'
};

/**
 * A license of the hosting company, recorded without saying why its document states no VAT.
 */
export const LICENSE_EXPENSE: ExpenseModel = {
    ...HOSTING_EXPENSE,
    id: EXPENSE_IDS.license,
    supplier: HOSTING_SUPPLIER,
    documentNumber: 'EH-2026-04',
    documentDate: day('2026-04-10'),
    performanceStart: day('2026-04-10'),
    performanceEnd: day('2026-04-10'),
    totals: [{ rate: 0, net: '120', tax: '0' }],
    receiptId: EXPENSE_IDS.receipt,
    postedEntryId: 'e0000001-0000-4000-8000-000000000011'
};

/**
 * Three years of hosting of the hosting company, billed at once, without saying how it was supplied.
 */
export const LONG_HOSTING_EXPENSE: ExpenseModel = {
    ...HOSTING_EXPENSE,
    id: EXPENSE_IDS.longHosting,
    documentNumber: 'EH-2026-05',
    documentDate: day('2026-04-15'),
    performanceStart: day('2024-04-01'),
    performanceEnd: day('2027-03-31'),
    totals: [{ rate: 0, net: '900', tax: '0', vatKind: 'EU_SERVICE', owedRate: 19 }],
    postedEntryId: 'e0000001-0000-4000-8000-000000000012'
};

/**
 * Advertising of the hosting company with German VAT, without saying what that VAT is.
 */
export const TAXED_FOREIGN_EXPENSE: ExpenseModel = {
    ...LICENSE_EXPENSE,
    id: EXPENSE_IDS.taxedForeign,
    documentNumber: 'EH-2026-06',
    totals: [{ rate: 19, net: '200', tax: '38' }],
    postedEntryId: 'e0000001-0000-4000-8000-000000000013'
};

const OWED_BY_BUYER: string = 'You owe the VAT on it to the tax office yourself, and deduct it in the same return.';

const REAL_ESTATE_KIND: VatPurchaseKindModel = {
    name: 'REAL_ESTATE',
    displayName: 'Land or a building in Germany',
    description: `You bought it, and by the contract at the notary the seller chose to have the sale taxed. ${OWED_BY_BUYER}`,
    owedRates: [19],
    isTax: false
};

const EU_GOODS_KIND: VatPurchaseKindModel = {
    name: 'EU_GOODS',
    displayName: 'Goods from another EU country',
    description: 'They came to Germany from another EU country or from Northern Ireland, wherever the supplier is based. If the supplier bills VAT of its '
        + `country, give it your VAT ID and ask for an invoice without it. ${OWED_BY_BUYER}`,
    owedRates: [19, 7, 0],
    isTax: false
};

const IMPORT_VAT_KIND: VatPurchaseKindModel = {
    name: 'IMPORT_VAT',
    displayName: 'Import VAT',
    description: 'The VAT that customs charged for goods from outside the EU, billed by customs or the carrier. Enter only that VAT here, and customs duty '
        + 'and fees as items of their own. The day it was done on is the one customs charged it on. You deduct it, for which you need the notice of '
        + 'customs. The carrier has it.',
    owedRates: [],
    isTax: true
};

/**
 * What the api asks about an amount without VAT of a supplier whose country isn't known.
 */
export const VAT_COUNTRY_QUESTION: VatPurchaseQuestionModel = {
    question: 'Where is the supplier based?',
    kinds: [],
    proposedKind: null,
    isRequired: true
};

/**
 * What the api asks about an amount without VAT of a supplier from another country of the EU.
 */
export const VAT_EU_QUESTION: VatPurchaseQuestionModel = {
    question: 'What did you buy?',
    kinds: [
        {
            name: 'EU_SERVICE',
            displayName: 'A service',
            description: `Such as software, hosting, advertising or advice. ${OWED_BY_BUYER}`,
            owedRates: [19, 7],
            isTax: false,
            asksContinuityAfterMonths: 12
        },
        EU_GOODS_KIND,
        {
            name: 'REVERSE_CHARGE',
            displayName: 'Work done in Germany',
            description: 'Work on land or a building in Germany, or something that was delivered and installed there. Also any service of a supplier in '
                + `a region outside the VAT area of the EU, such as the Canary Islands. ${OWED_BY_BUYER}`,
            owedRates: [19, 7],
            isTax: false,
            asksContinuityAfterMonths: 12
        },
        REAL_ESTATE_KIND,
        IMPORT_VAT_KIND,
        {
            name: 'NONE',
            displayName: 'Something without German VAT',
            description: 'Something used abroad, such as a hotel, a restaurant or fuel, a ticket for a flight, a train or a fair, something exempt, or goods '
                + 'of a supplier that is a small business in its country. VAT of another country is part of the amount.',
            owedRates: [],
            isTax: false
        }
    ],
    proposedKind: null,
    isRequired: true
};

/**
 * What the api asks about an amount with German VAT of a supplier from another country of the EU.
 */
export const VAT_EU_TAXED_QUESTION: VatPurchaseQuestionModel = {
    question: 'What did you buy?',
    kinds: [
        {
            name: 'EU_SERVICE',
            displayName: 'A service',
            description: `Such as software, hosting, advertising or advice. ${OWED_BY_BUYER} The VAT on the document isn't deducted and stays a cost. To `
                + 'not pay it, give the supplier your VAT ID and ask for an invoice without VAT.',
            owedRates: [19, 7],
            isTax: false,
            asksContinuityAfterMonths: 12
        },
        {
            name: 'SUPPLIER_VAT',
            displayName: 'Something the supplier sold in Germany',
            description: 'Goods that were in Germany already, such as in a warehouse, a service of a branch of the supplier in Germany, the rent of a '
                + 'building in Germany, or a ticket for a fair or a ride there. You deduct the VAT on the document.',
            owedRates: [],
            isTax: false
        },
        {
            name: 'NONE',
            displayName: 'Something with VAT of another country',
            description: 'Such as a hotel, a restaurant, fuel or a ticket abroad, or goods you bought there. That VAT isn\'t deducted in Germany and is '
                + 'part of the cost.',
            owedRates: [],
            isTax: false
        }
    ],
    proposedKind: null,
    isRequired: true
};

/**
 * What the api answers for an amount it asks nothing about, like one with VAT of a supplier from Germany.
 */
export const VAT_NO_QUESTION: VatPurchaseQuestionModel = { question: '', kinds: [], proposedKind: null, isRequired: false };

/**
 * What the api asks about an amount without VAT of a supplier from Germany.
 */
export const VAT_DOMESTIC_QUESTION: VatPurchaseQuestionModel = {
    question: 'Why does the document state no VAT?',
    kinds: [
        {
            name: 'NONE',
            displayName: 'No VAT applies',
            description: 'The supplier is a small business, or what it bills is exempt or no sale, such as an insurance, a rent, bank charges, customs '
                + 'duty, taxes or the fees of an authority.',
            owedRates: [],
            isTax: false
        },
        IMPORT_VAT_KIND,
        {
            name: 'REVERSE_CHARGE',
            displayName: 'You owe the VAT',
            description: 'The document says that the customer owes the VAT, such as for building work that is billed to a building company. '
                + OWED_BY_BUYER,
            owedRates: [19, 7],
            isTax: false
        },
        REAL_ESTATE_KIND,
        EU_GOODS_KIND,
        {
            name: 'NOT_STATED',
            displayName: 'It should state VAT and doesn\'t',
            description: 'Ask the supplier for a correct invoice first. Without one, the whole amount is a cost and no VAT is deducted.',
            owedRates: [],
            isTax: false
        }
    ],
    proposedKind: null,
    isRequired: true
};

/**
 * The expense that corrects an earlier one of the same supplier.
 */
export const CORRECTION_EXPENSE: ExpenseModel = {
    ...RECORDED_EXPENSE,
    id: EXPENSE_IDS.correction,
    documentNumber: 'SS-117',
    documentDate: day('2026-03-02'),
    totals: [{ rate: 19, net: '50', tax: '9.5' }],
    recordedAt: new Date('2026-03-05T08:00:00.000Z'),
    postedEntryId: 'e0000001-0000-4000-8000-000000000007',
    correctsExpenseId: EXPENSE_IDS.corrected
};

/**
 * The expense that one corrects.
 */
export const REPLACED_EXPENSE: ExpenseModel = {
    ...CORRECTION_EXPENSE,
    id: EXPENSE_IDS.corrected,
    documentNumber: 'SS-116',
    correctsExpenseId: null,
    correctedByExpenseId: EXPENSE_IDS.correction
};

/**
 * The expenses as the api answers their first page, the latest document first.
 */
export const EXPENSE_PAGE: PaginationResult<ExpenseModel> = {
    items: [DRAFT_EXPENSE, RECORDED_EXPENSE, CORRECTION_EXPENSE],
    totalAmount: 3
};

/**
 * The rent of May as a new expense, without an address, a VAT ID, a due date and a receipt.
 */
export const NEW_EXPENSE: ExpenseDataModel = {
    supplier: { name: 'Example Offices Ltd.', address: null, vatId: null },
    documentNumber: 'EO-2026-05',
    documentDate: day('2026-05-01'),
    dueDate: null,
    performanceStart: day('2026-05-01'),
    performanceEnd: day('2026-05-31'),
    totals: [{ rate: 19, net: '1000.00', tax: '190.00' }],
    currency: 'EUR',
    accountId: ACCOUNT_IDS.rent,
    receiptId: null
};

/**
 * The id of the stationery supplier in the supplier table of an app.
 */
export const SUPPLIER_ID: string = 'd0000001-0000-4000-8000-000000000001';

/**
 * The stationery supplier as the app keeps it, which moved since its last invoice.
 */
export const SUPPLIER: ExpenseSupplierModel = {
    name: 'Sample Stationery Inc.',
    address: '2 Sample Road\n54321 Sample City',
    vatId: 'DE987654321'
};

/**
 * The expenses of the stationery supplier as the api answers their first page, both assigned to it.
 */
export const SUPPLIER_EXPENSE_PAGE: PaginationResult<ExpenseModel> = {
    items: [{ ...RECORDED_EXPENSE, supplierId: SUPPLIER_ID }, { ...CORRECTION_EXPENSE, supplierId: SUPPLIER_ID }],
    totalAmount: 2
};

/**
 * What the e-invoice of a paper supplier states as an expense, as the api reads it from its xml: two rates, and a total
 * due that doesn't add up, which it states as a finding. Its seller isn't the stationery supplier.
 */
export const E_INVOICE_PROPOSAL: ExpenseReceiptProposalModel = {
    supplier: { name: 'Example Paper GmbH', address: 'Papierweg 3\n10115 Berlin\nDE', vatId: 'DE111222333' },
    documentNumber: 'EP-2026-051',
    documentDate: day('2026-04-10'),
    dueDate: day('2026-05-10'),
    performanceStart: day('2026-04-08'),
    performanceEnd: day('2026-04-08'),
    totals: [{ rate: 19, net: '200', tax: '38' }, { rate: 7, net: '50', tax: '3.5' }],
    items: [{ description: 'Copy paper', rate: 19, net: '200', tax: '38' }, { description: 'Manual', rate: 7, net: '50', tax: '3.5' }],
    currency: 'EUR',
    invoice: {
        syntax: ReceivedInvoiceSyntax.CII,
        number: 'EP-2026-051',
        typeCode: '380',
        creditNote: false,
        issueDate: day('2026-04-10'),
        dueDate: day('2026-05-10'),
        currency: 'EUR',
        seller: {
            name: 'Example Paper GmbH',
            vatId: 'DE111222333',
            address: { lines: ['Papierweg 3'], postcode: '10115', city: 'Berlin', countryId: 'DE' }
        },
        lines: [
            { id: '1', name: 'Copy paper', quantity: '40', unitCode: 'H87', netPrice: '5', total: '200', vatCategoryCode: 'S', vatRate: '19' },
            { id: '2', name: 'Manual', quantity: '1', unitCode: 'H87', netPrice: '50', total: '50', vatCategoryCode: 'S', vatRate: '7' }
        ],
        taxes: [
            { categoryCode: 'S', rate: '19', basis: '200', amount: '38' },
            { categoryCode: 'S', rate: '7', basis: '50', amount: '3.5' }
        ],
        totals: { lineTotal: '250', taxBasisTotal: '250', taxTotal: '41.5', grandTotal: '291.5', duePayable: '219.5' },
        paymentMeans: [],
        precedingInvoices: [],
        findings: [{ code: ReceivedInvoiceFindingCode.DUE_PAYABLE, message: 'The total with VAT less what was paid and plus the rounding is 291.5, but the invoice states 219.5 as due.' }]
    }
};

/**
 * The asset account of the office equipment, which the fixed assets are on. Not among the accounts of the books, so
 * that the reports stay as they are: the views of the fixed assets answer it beside them.
 */
export const OFFICE_EQUIPMENT: BookkeepingAccountModel = createAccount(
    'b6181a2b-1c5f-47da-88b9-04d637c9254b',
    '0410',
    'Office equipment',
    BookkeepingAccountType.ASSET,
    'assets.A.II.3'
);

/**
 * The day the laptop was bought.
 */
const LAPTOP_BOUGHT: Date = day('2024-08-08');

/**
 * The ids of the fixed assets of the fixtures.
 */
export const FIXED_ASSET_IDS: Record<'laptop' | 'desk' | 'painting', string> = {
    laptop: 'f0000001-0000-4000-8000-000000000001',
    desk: 'f0000001-0000-4000-8000-000000000002',
    painting: 'f0000001-0000-4000-8000-000000000003'
};

/**
 * A laptop, recorded as a fixed asset from the expense that bought it, depreciated in 36 months from August 2024, of
 * which 28 are posted.
 */
export const LAPTOP_ASSET: FixedAssetDetailsModel = {
    id: FIXED_ASSET_IDS.laptop,
    tenantId: TENANT_ID,
    name: 'Laptop',
    accountId: OFFICE_EQUIPMENT.id,
    acquisitionDate: LAPTOP_BOUGHT,
    cost: '1438.63',
    usefulLifeMonths: 36,
    method: FixedAssetDepreciationMethod.LINEAR,
    expenseId: EXPENSE_IDS.laptop,
    correctsAssetId: null,
    disposalDate: null,
    depreciated: '1118.88',
    bookValue: '319.75',
    canBeWrittenUp: false,
    leavesWithBusiness: false,
    correctedByAssetId: null
};

/**
 * A desk, sold in June 2026, whose book value left was posted off then.
 */
export const DESK_ASSET: FixedAssetDetailsModel = {
    id: FIXED_ASSET_IDS.desk,
    tenantId: TENANT_ID,
    name: 'Desk',
    accountId: OFFICE_EQUIPMENT.id,
    acquisitionDate: day('2025-03-10'),
    cost: '850',
    usefulLifeMonths: 156,
    method: FixedAssetDepreciationMethod.LINEAR,
    expenseId: null,
    correctsAssetId: null,
    disposalDate: day('2026-06-30'),
    depreciated: '87.2',
    bookValue: '0',
    canBeWrittenUp: false,
    leavesWithBusiness: false,
    correctedByAssetId: null
};

/**
 * A painting, which doesn't wear out and keeps its cost.
 */
export const PAINTING_ASSET: FixedAssetDetailsModel = {
    id: FIXED_ASSET_IDS.painting,
    tenantId: TENANT_ID,
    name: 'Painting',
    accountId: OFFICE_EQUIPMENT.id,
    acquisitionDate: day('2025-05-20'),
    cost: '4000',
    usefulLifeMonths: null,
    method: FixedAssetDepreciationMethod.NONE,
    expenseId: null,
    correctsAssetId: null,
    disposalDate: null,
    depreciated: '0',
    bookValue: '4000',
    canBeWrittenUp: false,
    leavesWithBusiness: false,
    correctedByAssetId: null
};

/**
 * The fixed assets as the api answers their first page.
 */
export const FIXED_ASSET_PAGE: PaginationResult<FixedAssetDetailsModel> = { items: [LAPTOP_ASSET, DESK_ASSET], totalAmount: 2 };

/**
 * The first three months of the depreciation schedule of the laptop.
 */
export const LAPTOP_SCHEDULE: FixedAssetDepreciationMonthModel[] = [
    { day: day('2024-08-31'), amount: '39.96', extraordinary: '0', depreciated: '39.96', bookValue: '1398.67' },
    { day: day('2024-09-30'), amount: '39.96', extraordinary: '0', depreciated: '79.92', bookValue: '1358.71' },
    { day: day('2024-10-31'), amount: '39.96', extraordinary: '0', depreciated: '119.88', bookValue: '1318.75' }
];

/**
 * The ids of the write-down of the laptop and of the entry written for it by hand.
 */
export const VALUE_CHANGE_IDS: Record<'writeDown' | 'undone' | 'entry', string> = {
    writeDown: 'f0000002-0000-4000-8000-000000000001',
    undone: 'f0000002-0000-4000-8000-000000000002',
    entry: 'e0000001-0000-4000-8000-000000000021'
};

/**
 * The write-down of the laptop, and one undone before it.
 */
export const LAPTOP_VALUE_CHANGES: FixedAssetValueChangeModel[] = [
    {
        id: VALUE_CHANGE_IDS.undone,
        tenantId: TENANT_ID,
        assetId: FIXED_ASSET_IDS.laptop,
        kind: FixedAssetValueChangeKind.WRITE_DOWN,
        date: day('2026-10-02'),
        amount: '150',
        entryId: 'e0000001-0000-4000-8000-000000000022',
        spreadFrom: null,
        cancelledAt: new Date('2026-10-05T10:00:00.000Z')
    },
    {
        id: VALUE_CHANGE_IDS.writeDown,
        tenantId: TENANT_ID,
        assetId: FIXED_ASSET_IDS.laptop,
        kind: FixedAssetValueChangeKind.WRITE_DOWN,
        date: day('2026-10-20'),
        amount: '100.5',
        entryId: VALUE_CHANGE_IDS.entry,
        spreadFrom: null,
        cancelledAt: null
    }
];

/**
 * The entries on the account of the office equipment: a write-down written by hand, the depreciation of a month and a
 * purchase, which debits the account.
 */
export const OFFICE_EQUIPMENT_ENTRIES: JournalEntryDetailsModel[] = [
    createEntry(VALUE_CHANGE_IDS.entry, 9, '2026-10-20', 'Laptop with a broken display', [
        [ACCOUNT_IDS.rent, 'debit', '100.5'],
        [OFFICE_EQUIPMENT.id, 'credit', '100.5']
    ]),
    createEntry('e0000001-0000-4000-8000-000000000023', 8, '2026-09-30', 'Depreciation of September', [
        [ACCOUNT_IDS.rent, 'debit', '39.96'],
        [OFFICE_EQUIPMENT.id, 'credit', '39.96']
    ], { sourceType: 'bookkeeping.depreciation', sourceId: '2026-09/1' }),
    createEntry('e0000001-0000-4000-8000-000000000024', 7, '2026-09-02', 'Desk lamp', [
        [OFFICE_EQUIPMENT.id, 'debit', '80'],
        [ACCOUNT_IDS.bank, 'credit', '80']
    ])
];

/**
 * The laptop, bought by an expense recorded on the account of the office equipment, without input tax.
 */
export const LAPTOP_EXPENSE: ExpenseModel = {
    ...RECORDED_EXPENSE,
    id: EXPENSE_IDS.laptop,
    supplier: { name: 'Sample Computers Ltd.', address: null, vatId: null },
    documentNumber: 'SC-2024-311',
    documentDate: LAPTOP_BOUGHT,
    totals: [{ rate: 0, net: '1438.63', tax: '0' }],
    accountId: OFFICE_EQUIPMENT.id,
    recordedAt: new Date('2024-08-09T08:00:00.000Z'),
    postedEntryId: 'e0000001-0000-4000-8000-000000000008'
};

/**
 * What the api proposes for a fixed asset recorded from the expense of the laptop.
 */
export const LAPTOP_PROPOSAL: FixedAssetProposalModel = {
    name: 'Sample Computers Ltd. SC-2024-311',
    accountId: OFFICE_EQUIPMENT.id,
    acquisitionDate: LAPTOP_BOUGHT,
    cost: '1438.63',
    expenseId: EXPENSE_IDS.laptop
};

/**
 * The posting rules of the books: the receivables, the revenue and the output tax of the standard rate, and the legal
 * reserve of a UG.
 */
export const POSTING_RULES: PostingRulesModel = {
    receivablesAccountId: ACCOUNT_IDS.receivables,
    payablesAccountId: null,
    revenueAccounts: [{ categoryCode: 'S', rate: 19, accountId: ACCOUNT_IDS.revenue }],
    purchaseAccounts: null,
    outputTaxAccounts: [{ rate: 19, accountId: ACCOUNT_IDS.outputTax }],
    inputTaxAccounts: [],
    paymentDifferenceAccounts: [],
    bankAccounts: [],
    conformanceAccounts: {
        [UG_LEGAL_RESERVE]: { legalReserveAccountId: ACCOUNT_IDS.reserve, reserveAllocationAccountId: ACCOUNT_IDS.reserveAllocation }
    }
};

/**
 * The rule set of the open fiscal year 2026, valid from its start.
 */
export const POSTING_RULE_SET_2026: PostingRuleSetModel = {
    id: 'e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b',
    tenantId: TENANT_ID,
    fiscalYearId: FISCAL_YEAR_IDS.year2026,
    validFrom: new Date('2026-01-01T00:00:00.000Z'),
    rules: POSTING_RULES
};

/**
 * The fiscal year 2027 as the api proposes to add it after 2026, which needs the average number of employees, the
 * receivables and the revenue.
 */
export const FISCAL_YEAR_PROPOSAL_2027: BookkeepingFiscalYearProposalModel = {
    start: '2027-01-01T00:00:00.000Z',
    end: '2027-12-31T00:00:00.000Z',
    isFirst: false,
    conformances: null,
    additionalConformances: [],
    conformanceValues: { [HGB_CORPORATION]: { averageEmployees: 2 } },
    balanceSheetNote: null,
    postingRules: POSTING_RULES,
    // `fields` beside `paths` as zibri 3.5 answers them, until zibri 4.0 removes them.
    /* eslint-disable typescript/no-deprecated -- zibri-contract 3.x requires the deprecated `fields` beside `paths` */
    requirements: [
        { paths: [`conformanceValues.${HGB_CORPORATION}.averageEmployees`], fields: ['averageEmployees'] },
        { paths: ['postingRules.receivablesAccountId'], fields: ['postingRules.receivablesAccountId'] },
        { paths: ['postingRules.revenueAccounts'], fields: ['postingRules.revenueAccounts'] }
    ],
    /* eslint-enable typescript/no-deprecated */
    conformanceForms: CONFORMANCE_FORMS,
    notices: [],
    derivedConformances: ['hgb-corporation'],
    additionalConformanceOptions: ['ustg-small-business'],
    maxMonths: 12,
    postingRuleFields: [
        'receivablesAccountId',
        'payablesAccountId',
        'revenueAccounts',
        'purchaseAccounts',
        'outputTaxAccounts',
        'inputTaxAccounts',
        'paymentDifferenceAccounts',
        'bankAccounts'
    ]
};

/**
 * What the api sends: json, whose dates are strings.
 * @param value - A model of the fixtures.
 * @returns The value as json parses it.
 */
export function toJson(value: unknown): object {
    return JSON.parse(JSON.stringify(value)) as object;
}
/**
 * What the api requires of the open fiscal year 2026 and what applies to it, the same as of the fiscal year after it.
 */
export const FISCAL_YEAR_REQUIREMENTS_2026: BookkeepingFiscalYearRequirementsModel = {
    requirements: FISCAL_YEAR_PROPOSAL_2027.requirements,
    notices: [],
    derivedConformances: FISCAL_YEAR_PROPOSAL_2027.derivedConformances,
    additionalConformanceOptions: FISCAL_YEAR_PROPOSAL_2027.additionalConformanceOptions,
    maxMonths: FISCAL_YEAR_PROPOSAL_2027.maxMonths,
    postingRuleFields: FISCAL_YEAR_PROPOSAL_2027.postingRuleFields,
    conformanceForms: FISCAL_YEAR_PROPOSAL_2027.conformanceForms
};

/**
 * What the fiscal year 2026 needs in books with a VAT method, with the form of the law on the VAT.
 */
export const FISCAL_YEAR_REQUIREMENTS_WITH_VAT: BookkeepingFiscalYearRequirementsModel = {
    ...FISCAL_YEAR_REQUIREMENTS_2026,
    postingRuleFields: [
        ...FISCAL_YEAR_REQUIREMENTS_2026.postingRuleFields,
        'outputTaxNotDueAccounts',
        'inputTaxNotDueAccounts',
        'vatSettlementAccountIds'
    ],
    derivedConformances: [...FISCAL_YEAR_REQUIREMENTS_2026.derivedConformances, 'ustg'],
    conformanceForms: [...FISCAL_YEAR_REQUIREMENTS_2026.conformanceForms, USTG_CONFORMANCE_FORM]
};

// the revenue and the expenses of each month of 2026, invented for the overview, which has no other report to match
const MONTHLY_REVENUE_2026: string[] = ['1200', '800', '1500', '900', '1100', '1300', '700', '950', '1400', '1250', '1600', '1800'];
const MONTHLY_EXPENSES_2026: string[] = ['400', '650', '300', '1200', '500', '450', '800', '350', '600', '500', '700', '900'];

/**
 * The revenue, the expenses and the result of each month of the fiscal year 2026, and of the whole year.
 */
export const MONTHLY_RESULTS_2026: BookkeepingMonthlyResultsModel = {
    fiscalYearId: FISCAL_YEAR_IDS.year2026,
    months: MONTHLY_REVENUE_2026.map((revenue, month) => {
        const expenses: string = MONTHLY_EXPENSES_2026[month] ?? '0';
        return {
            from: new Date(Date.UTC(2026, month, 1)),
            // day 0 of the next month is the last of this one
            until: new Date(Date.UTC(2026, month + 1, 0)),
            revenue,
            expenses,
            result: String(Number(revenue) - Number(expenses))
        };
    }),
    revenue: '14500',
    expenses: '7350',
    result: '7150'
};

/**
 * The settings of the books once the VAT is owed by invoices, from the start of 2026 on.
 */
export const VAT_SETTINGS: BookkeepingSettingsModel = {
    ...SETTINGS,
    vatMethods: [{ method: VatMethod.INVOICED, validFrom: day(START_2026) }]
};

/**
 * The ids of the accounts for the VAT of VAT_ACCOUNTS.
 */
export const VAT_ACCOUNT_IDS: Record<'inputTax' | 'waitingTax' | 'discount' | 'assetSales' | 'buyerVat' | 'buyerInputTax' | 'importVat', string> = {
    inputTax: 'b6180b2b-1c5f-47da-88b9-a4d637c9254b',
    waitingTax: 'c7291c3c-2d60-48eb-99ca-b5e748da365c',
    discount: 'd83a2d4d-3e71-49fc-aadb-c6f859eb476d',
    assetSales: '1c7e6b81-72b5-4d30-8e1f-0adc9d2f8ba1',
    buyerVat: 'e94b3e5e-4f82-4a0d-bbec-d7a96afc587e',
    buyerInputTax: 'fa5c4f6f-5093-4b1e-8cfd-e8ba7b0d698f',
    importVat: '0b6d5a70-61a4-4c2f-9d0e-f9cb8c1e7a90'
};

/**
 * The accounts of books that deduct VAT, and that have an account for the VAT that waits for a payment.
 */
export const VAT_ACCOUNTS: BookkeepingAccountModel[] = [
    ...ACCOUNTS,
    createAccount(VAT_ACCOUNT_IDS.inputTax, '1576', 'Input tax 19 %', BookkeepingAccountType.ASSET, 'assets.B.II.4'),
    createAccount(VAT_ACCOUNT_IDS.waitingTax, '1766', 'Output tax not due 19 %', BookkeepingAccountType.LIABILITY, 'equity-and-liabilities.C.8'),
    createAccount(VAT_ACCOUNT_IDS.discount, '8700', 'Reductions of the revenue', BookkeepingAccountType.REVENUE, 'income-statement.1'),
    createAccount(VAT_ACCOUNT_IDS.assetSales, '8820', 'Assets sold', BookkeepingAccountType.REVENUE, 'income-statement.4'),
    createAccount(VAT_ACCOUNT_IDS.buyerVat, '1787', 'VAT owed as the buyer 19 %', BookkeepingAccountType.LIABILITY, 'equity-and-liabilities.C.8'),
    createAccount(VAT_ACCOUNT_IDS.buyerInputTax, '1577', 'Input tax of VAT owed as the buyer 19 %', BookkeepingAccountType.ASSET, 'assets.B.II.4'),
    createAccount(VAT_ACCOUNT_IDS.importVat, '1588', 'Import VAT', BookkeepingAccountType.ASSET, 'assets.B.II.4')
];

const KINDS_OF_BUYER: VatPurchaseAccountKindModel[] = [
    {
        name: 'EU_SERVICE',
        displayName: 'A service from another EU country, § 13b (1) UStG',
        dayDescription: 'Counts in the month the work was done in. If you paid before, it counts in the month of the payment.'
    },
    ...[['REAL_ESTATE', 'Land or a building in Germany, § 13b (2) no. 3 UStG'], ['REVERSE_CHARGE', 'Something else whose VAT you owe, § 13b (2) UStG']]
        .map(([name = '', displayName = '']) => ({
            name,
            displayName,
            dayDescription: 'Counts in the month of the invoice, not before the work was done and at the latest in the month after it. If you paid before, '
                + 'it counts in the month of the payment.'
        }))
];

/**
 * The accounts of those books for VAT the company owes itself, its input tax and import VAT, as zibri answers them.
 */
export const VAT_PURCHASE_ACCOUNTS: VatPurchaseAccountDetailsModel[] = [
    { accountId: VAT_ACCOUNT_IDS.buyerVat, case: VatCase.TAXED, rate: 19, kinds: KINDS_OF_BUYER },
    { accountId: VAT_ACCOUNT_IDS.buyerInputTax, case: VatCase.INPUT_TAX, rate: 19, kinds: KINDS_OF_BUYER },
    {
        accountId: VAT_ACCOUNT_IDS.importVat,
        case: VatCase.INPUT_TAX,
        // eslint-disable-next-line unicorn/no-null -- the api answers null for VAT without a rate
        rate: null,
        kinds: [{ name: 'IMPORT_VAT', displayName: 'Import VAT', dayDescription: 'Counts in the month customs charged it in.' }]
    }
];

/**
 * By which accounts an entry of those books needs to say what the VAT of something bought or sold is, as zibri answers them.
 */
export const VAT_PAYMENT_ACCOUNTS: VatPaymentAccountsModel = {
    questions: [
        {
            question: 'Is this payment for something you sold?',
            isOfSales: true,
            kinds: [
                {
                    name: UstgPaymentKind.NONE,
                    displayName: 'No, nothing was sold',
                    description: 'Such as the damages an insurance pays, or a grant you give nothing in return for. It has no effect on the VAT.',
                    needsExpense: false,
                    needsInvoice: false,
                    vatCase: VatCase.NO_EFFECT
                },
                {
                    name: UstgPaymentKind.SOLD,
                    displayName: 'Yes, something with VAT',
                    description: 'Also a machine you sold used, what the staff get for free, and what a customer gets back or pays less.',
                    needsExpense: false,
                    needsInvoice: true,
                    vatCase: null
                },
                {
                    name: UstgPaymentKind.SOLD_EXEMPT,
                    displayName: 'Yes, something exempt from VAT',
                    description: 'Something § 4 UStG exempts in Germany, such as letting a flat. The VAT return states its amount.',
                    needsExpense: false,
                    needsInvoice: true,
                    vatCase: VatCase.EXEMPT
                }
            ],
            accountIds: [ACCOUNT_IDS.revenue, VAT_ACCOUNT_IDS.discount, VAT_ACCOUNT_IDS.assetSales]
        },
        {
            question: 'Does this payment hold VAT?',
            isOfSales: false,
            kinds: [
                {
                    name: UstgPaymentKind.NONE,
                    displayName: 'No VAT applies',
                    description: 'Such as the charges of a bank in Germany, an insurance, a rent without VAT, a contribution, a fee of an authority, or '
                        + 'something bought from a small business.',
                    needsExpense: false,
                    needsInvoice: false,
                    vatCase: VatCase.NO_EFFECT
                },
                {
                    name: UstgPaymentKind.VAT_STATED,
                    displayName: 'Its invoice states VAT',
                    description: 'Also one that should state VAT and doesn\'t, and one of customs or a carrier for import VAT. Record it as an expense, '
                        + 'which deducts the VAT, and match the payment with that.',
                    needsExpense: true,
                    needsInvoice: false,
                    vatCase: null
                },
                {
                    name: UstgPaymentKind.VAT_OWED,
                    displayName: 'You owe the VAT, or the supplier is based abroad',
                    description: 'The invoice says that the customer owes the VAT, or a company abroad was paid, such as for software, advertising or a '
                        + 'bank account. Record it as an expense, which says whether you owe VAT on it, and match the payment with that.',
                    needsExpense: true,
                    needsInvoice: false,
                    vatCase: null
                }
            ],
            accountIds: [ACCOUNT_IDS.rent]
        }
    ],
    paidFromAccountIds: [ACCOUNT_IDS.bank, ACCOUNT_IDS.receivables, ACCOUNT_IDS.revenue],
    costAccountIds: [ACCOUNT_IDS.rent, ACCOUNT_IDS.oldRent],
    openingBalances: {
        day: new Date('2026-01-01T00:00:00.000Z'),
        equityAccountIds: [ACCOUNT_IDS.capital, ACCOUNT_IDS.reserve, ACCOUNT_IDS.carriedForward],
        incomeStatementAccountIds: [ACCOUNT_IDS.revenue, ACCOUNT_IDS.rent, ACCOUNT_IDS.oldRent]
    }
};

/**
 * The posting rules of those books.
 */
export const VAT_RULE_SET_2026: PostingRuleSetModel = {
    ...POSTING_RULE_SET_2026,
    rules: {
        ...POSTING_RULES,
        inputTaxAccounts: [{ rate: 19, accountId: VAT_ACCOUNT_IDS.inputTax }],
        outputTaxNotDueAccounts: [{ rate: 19, accountId: VAT_ACCOUNT_IDS.waitingTax }],
        bankAccounts: [{ bankAccountId: 'bank-account', accountId: ACCOUNT_IDS.bank }]
    }
};

/**
 * The id of the account for services to businesses in other EU countries, of VAT_ABROAD_ACCOUNTS.
 */
export const REVENUE_ABROAD_ID: string = '2d8f7c92-83c6-4e41-9f20-1bed0e3f9cb2';

/**
 * The id of the account for goods for businesses in other EU countries, of VAT_ABROAD_ACCOUNTS.
 */
export const GOODS_ABROAD_ID: string = '2d8f7c92-83c6-4e41-9f20-1bed0e3f9cb3';

/**
 * The id of the account for rent, which is exempt from VAT, of VAT_ABROAD_ACCOUNTS.
 */
export const RENTED_ID: string = '2d8f7c92-83c6-4e41-9f20-1bed0e3f9cb4';

/**
 * The accounts of books with VAT that also sell to businesses in other EU countries, and rent out a flat.
 */
export const VAT_ABROAD_ACCOUNTS: BookkeepingAccountModel[] = [
    ...VAT_ACCOUNTS,
    createAccount(REVENUE_ABROAD_ID, '8336', 'Services to other EU countries', BookkeepingAccountType.REVENUE, 'income-statement.1'),
    createAccount(GOODS_ABROAD_ID, '8125', 'Goods to other EU countries', BookkeepingAccountType.REVENUE, 'income-statement.1'),
    createAccount(RENTED_ID, '8105', 'Exempt rent', BookkeepingAccountType.REVENUE, 'income-statement.1')
];

/**
 * The posting rules of those books, whose accounts abroad are only for services and for goods.
 */
export const VAT_ABROAD_RULE_SET: PostingRuleSetModel = {
    ...VAT_RULE_SET_2026,
    rules: {
        ...VAT_RULE_SET_2026.rules,
        revenueAccounts: [
            ...VAT_RULE_SET_2026.rules.revenueAccounts,
            { categoryCode: 'AE', rate: 0, accountId: REVENUE_ABROAD_ID, saleKind: 'SERVICE_TO_EU' },
            { categoryCode: 'K', rate: 0, accountId: GOODS_ABROAD_ID, saleKind: 'GOODS_TO_EU' },
            { categoryCode: 'E', rate: 0, accountId: RENTED_ID }
        ]
    }
};

/**
 * The return of the VAT of a month, as a conformance of the law on the VAT asks for it, due on the 10th of the next one.
 * @param year - The calendar year.
 * @param month - The month, from 1 to 12. One below or above that is of the year before or after.
 * @param amount - What it states to pay, a decimal string.
 * @param isFiled - Whether it was filed, on the 8th of the next month.
 * @returns The obligation.
 */
export function createVatReturn(year: number, month: number, amount: string, isFiled: boolean = false): BookkeepingObligationModel {
    const first: string = new Date(Date.UTC(year, month - 1, 1)).toISOString();
    const [ofYear, ofMonth] = first.split('-');
    return {
        conformance: 'ustg',
        name: `vat-return-${ofYear}-${ofMonth}`,
        title: `Advance VAT return for ${ofMonth}/${ofYear}`,
        description: `File the advance return of the VAT of ${ofMonth}/${ofYear} with the tax office and pay what it states, § 18 (1) UStG.`,
        dueOn: new Date(Date.UTC(year, month, 10)).toISOString(),
        fulfillableFrom: new Date(Date.UTC(year, month, 1)).toISOString(),
        amount,
        fulfilledAt: isFiled ? new Date(Date.UTC(year, month, 8)).toISOString() : null,
        manual: true,
        fillIn: true,
        grantedActions: [BookkeepingObligationAction.FULFILL]
    };
}

/**
 * Creates the EU sales list of a quarter, which states no amount and is written as the file ELSTER takes.
 * @param year - The year, like 2027.
 * @param quarter - The quarter, from 1 to 4.
 * @returns The obligation.
 */
export function createSalesList(year: number, quarter: number): BookkeepingObligationModel {
    const period: string = `quarter ${quarter} of ${year}`;
    return {
        conformance: 'ustg',
        name: `sales-list-${year}-q${quarter}`,
        title: `EU sales list for ${period}`,
        description: `Tell the Bundeszentralamt für Steuern what you sold without VAT to businesses in other EU countries in ${period}, by their VAT IDs, § 18a UStG. Nothing is paid with it.`,
        dueOn: new Date(Date.UTC(year, quarter * 3, 25)).toISOString(),
        fulfillableFrom: new Date(Date.UTC(year, quarter * 3, 1)).toISOString(),
        fulfilledAt: null,
        manual: true,
        fillIn: true,
        exporters: [{ name: 'elster-csv', mimeType: 'text/csv', fileExtension: 'csv' }],
        grantedActions: [BookkeepingObligationAction.FULFILL]
    };
}

/**
 * The formats an api offers a return of the VAT in, to file it with another program.
 */
export const VAT_RETURN_EXPORTERS: BookkeepingObligationExporterModel[] = [
    { name: 'json', mimeType: 'application/json', fileExtension: 'json' },
    { name: 'elster', mimeType: 'application/xml', fileExtension: 'xml' }
];

/**
 * What the returns of the VAT of 2026 need to know before the books can tell them.
 */
export const VAT_VALUES_OBLIGATION: BookkeepingObligationModel = {
    conformance: 'ustg',
    name: 'vat-return-values-2026',
    title: 'Information on the VAT of 2026',
    description: 'Say in the values of the fiscal year what the returns of the VAT of 2026 depend on: Start of the business.',
    dueOn: '2026-02-10T00:00:00.000Z',
    fulfillableFrom: '2026-01-01T00:00:00.000Z',
    needsFiscalYearValues: true,
    fulfilledAt: null,
    manual: false,
    grantedActions: []
};

/**
 * How to fill in the return of the VAT of a month, as the api answers it.
 */
export const VAT_RETURN_FILL_IN: BookkeepingObligationFillInModel = {
    title: 'Umsatzsteuer-Voranmeldung 03/2026',
    hint: 'In Mein ELSTER unter „Formulare & Leistungen“, „Umsatzsteuer“: die Umsatzsteuer-Voranmeldung 2026.',
    warning: null,
    sections: [
        {
            form: 'USt 1 A',
            title: 'Angaben zur Voranmeldung',
            fields: [
                { line: null, code: null, label: 'Voranmeldungszeitraum', value: 'März 2026', note: null, transmissionId: null },
                { line: '13', code: '81', label: 'Umsätze zum Steuersatz von 19 %', value: '1000', note: null, transmissionId: null },
                { line: '38', code: '66', label: 'Vorsteuerbeträge aus Rechnungen', value: '19,00', note: null, transmissionId: null }
            ]
        }
    ],
    checks: [{ label: 'Verbleibende Umsatzsteuer-Vorauszahlung (Zeile 50, Kennzahl 83)', value: '171,00' }]
};

/**
 * The id of the invoice that may replace a cancelled one.
 */
export const REPLACING_INVOICE_ID: string = 'b0000001-0000-4000-8000-000000000002';

/**
 * One open question about the VAT of each kind: what the entry of an invoice posted by hand means for it, the day the
 * document of an expense was received, the days of what another one pays for, the cancelled invoice a later one replaces, VAT
 * on an account the posting rules don't name, an invoice paid without its payment in the books, and why the document of an
 * expense states no VAT.
 */
export const VAT_QUESTIONS: VatQuestionModel[] = [
    {
        kind: VatQuestionKind.RECORDS,
        entryId: ENTRY_IDS.invoice,
        accountId: null,
        expenseId: null,
        invoiceId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'The entry books €190.00 of VAT on the account 1776 Output tax 19 %, and needs to say what the VAT is for.'
    },
    {
        kind: VatQuestionKind.RECEIVED,
        entryId: RECORDED_EXPENSE.postedEntryId ?? null,
        accountId: null,
        expenseId: EXPENSE_IDS.recorded,
        invoiceId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'The expense SS-118 is dated 2026-03-20 and recorded in another month. It needs the day its document was received, as its input tax isn\'t deducted before, § 15 (1) sentence 1 no. 1 UStG.'
    },
    {
        kind: VatQuestionKind.PERFORMANCE,
        entryId: PHONE_EXPENSE.postedEntryId ?? null,
        accountId: null,
        expenseId: PHONE_EXPENSE.id,
        invoiceId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'The expense ST-2026-77 needs the day or the period of what it pays for, as its input tax isn\'t deducted before the work is done. An invoice of more than 250 € states it, § 14 (4) no. 6 UStG and § 33 UStDV.'
    },
    {
        kind: VatQuestionKind.REPLACEMENT,
        entryId: null,
        accountId: null,
        expenseId: null,
        invoiceId: REPLACING_INVOICE_ID,
        replaceableInvoiceNumbers: ['RE-2026-0007', 'RE-2026-0009'],
        statementProblem: null,
        rate: null,
        message: 'The invoice RE-2026-0012 may be issued in place of a cancelled one: RE-2026-0007, RE-2026-0009. Say which one it replaces, or that it replaces none, as the month its VAT is owed in depends on it.'
    },
    {
        kind: VatQuestionKind.ACCOUNT,
        entryId: ENTRY_IDS.invoice,
        accountId: 'c0000001-0000-4000-8000-000000001775',
        expenseId: null,
        invoiceId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'The posting rules don\'t name the account 1775 Output tax 16 %, so no return states the VAT on it. Its entries, 2 of them: 4 (2026-03-10), 7 (2026-04-15). If it is the right account, name it in the posting rules: for its rate, among the accounts the VAT is settled on, or among those of the VAT declared elsewhere, such as through the One-Stop-Shop. Otherwise reverse the entries and post the VAT on the account the rules name for its rate.'
    },
    {
        kind: VatQuestionKind.PAYMENT,
        entryId: null,
        accountId: null,
        expenseId: null,
        invoiceId: 'b0000001-0000-4000-8000-000000000004',
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'More was paid of the invoice RE-2026-0014 than the books hold, so €19.00 of its VAT waits and no return states it. Post the payment by hand, with RE-2026-0014 as its document.'
    },
    {
        kind: VatQuestionKind.PURCHASE,
        entryId: LICENSE_EXPENSE.postedEntryId ?? null,
        accountId: null,
        expenseId: LICENSE_EXPENSE.id,
        invoiceId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: 0,
        message: 'The expense EH-2026-04 states €120.00 without VAT, and needs to say what that is: A service, Work done in Germany, Land or a building in Germany, Something without German VAT.'
    }
];

/**
 * The question how something that took longer than a year was supplied.
 */
export const VAT_CONTINUITY_QUESTION: VatQuestionModel = {
    kind: VatQuestionKind.CONTINUITY,
    entryId: LONG_HOSTING_EXPENSE.postedEntryId ?? null,
    accountId: null,
    expenseId: LONG_HOSTING_EXPENSE.id,
    invoiceId: null,
    replaceableInvoiceNumbers: [],
    statementProblem: null,
    rate: null,
    message: 'The expense EH-2026-05 pays for more than a year. It needs to say whether that was supplied all the time, such as hosting, or finished at the end, such as a project. You owe the VAT of what a supplier abroad supplies all the time at the end of each calendar year, § 13b (3) UStG.'
};

/**
 * The question what the VAT is that a supplier from abroad states.
 */
export const VAT_TAXED_QUESTION: VatQuestionModel = {
    kind: VatQuestionKind.PURCHASE,
    entryId: TAXED_FOREIGN_EXPENSE.postedEntryId ?? null,
    accountId: null,
    expenseId: TAXED_FOREIGN_EXPENSE.id,
    invoiceId: null,
    replaceableInvoiceNumbers: [],
    statementProblem: null,
    rate: 19,
    message: 'The expense EH-2026-06 states 19 % VAT on €200.00 although its supplier is based abroad, and needs to say what that is: A service, Something the supplier sold in Germany, Something with VAT of another country.'
};

/**
 * The question about the exchange rates of a month that aren't published yet, which settles itself.
 */
export const VAT_EXCHANGE_RATE_QUESTION: VatQuestionModel = {
    kind: VatQuestionKind.EXCHANGE_RATE,
    entryId: null,
    accountId: null,
    expenseId: null,
    invoiceId: null,
    replaceableInvoiceNumbers: [],
    statementProblem: null,
    rate: null,
    message: 'The average exchange rates of 2026-04 aren\'t published yet or can\'t be loaded, and the VAT of these expenses is converted at them: AC-2026-31. They come in the first days of the month after it and are loaded by themselves. Try again then.'
};

/**
 * That the invoice replaces the first cancelled one offered.
 */
export const VAT_REPLACEMENT: VatReplacementModel = {
    id: 'b0000001-0000-4000-8000-000000000003',
    tenantId: TENANT_ID,
    invoiceId: REPLACING_INVOICE_ID,
    replacedInvoices: [{ number: 'RE-2026-0007', date: day('2026-02-10') }],
    confirmedAt: new Date('2026-05-04T08:00:00.000Z')
};

/**
 * What the books tell apart of what is sold without VAT, as zibri answers it.
 */
export const VAT_UNCHARGED_KINDS: VatUnchargedKindModel[] = [
    {
        name: 'SERVICE_TO_EU',
        displayName: 'A service for a business in another EU country, § 3a (2) UStG',
        description: 'Such as software, hosting, advertising or advice. The customer owes the VAT in its country.',
        categoryCodes: ['AE', 'O'],
        vatNumberRule: VatNumberRule.EVIDENCE
    },
    {
        name: 'GOODS_TO_EU',
        displayName: 'Goods for a business that go to another EU country, § 4 no. 1 b UStG',
        description: 'Exempt with a valid VAT ID of the customer from another EU country and a proof of the delivery.',
        categoryCodes: ['K'],
        vatNumberRule: VatNumberRule.CONDITION,
        needsDeliveryProof: true
    },
    {
        name: 'WORK_IN_EU',
        displayName: 'Work at a place in another EU country, § 3a (3) UStG',
        description: 'Work on land or a building there, food in a restaurant or a ticket for an event there, whose VAT the customer owes there.',
        categoryCodes: ['AE', 'O']
    },
    {
        name: 'OUTSIDE_EU',
        displayName: 'Something taxed outside the EU',
        description: 'Such as a service for a business outside the EU, or work on land or a building there. No German VAT is owed on it.',
        categoryCodes: ['O']
    },
    {
        name: 'NO_SALE',
        displayName: 'Nothing that was sold',
        description: 'Such as damages or a contractual penalty. No VAT is owed on it, and no return states it.',
        categoryCodes: ['O']
    }
];

/**
 * Some of what a return states apart, as zibri answers it: something sold with VAT, and the rent of a building.
 */
export const VAT_STATED_KINDS: VatStatedKindModel[] = [
    {
        name: 'DIGITAL_FOR_PRIVATE_EU',
        displayName: 'A digital service for a private customer',
        description: 'Such as software, hosting, streaming, or access to the telephone or the internet. A customer who tells you no VAT ID counts as a private one.',
        case: VatCase.TAXED
    },
    {
        name: 'EXEMPT_RENT',
        displayName: 'The rent of land or a building',
        description: 'Exempt by § 4 no. 12 UStG, such as flats, offices and land. Rooms and camping sites for a short time, parking spaces and machines are taxed.',
        case: VatCase.EXEMPT
    },
    {
        name: 'EXEMPT_SERVICE',
        displayName: 'Health, teaching, care, culture or another exempt service',
        description: 'Exempt by § 4 no. 8 i, 9 b, 11 or 13 to 29 UStG, such as medical treatment, teaching, care or insurance brokerage.',
        case: VatCase.EXEMPT
    }
];

/**
 * What the api asks about an item without VAT for a business in another EU country, which is a service most of the time.
 */
export const VAT_SALE_QUESTION: VatSaleQuestionModel = {
    question: 'What did you sell?',
    kinds: [
        {
            name: 'SERVICE_TO_EU',
            displayName: 'A service',
            description: 'Such as software, hosting, advertising or advice for a business. The customer owes the VAT in its country. You state it in the '
                + 'advance return and in the EU sales list.',
            vats: [{ rate: 0, categoryCode: 'AE' }]
        },
        {
            name: 'WORK_IN_EU',
            displayName: 'Work at a place in another EU country',
            description: 'Work on land or a building there, food in a restaurant or a ticket for an event there, whose VAT the customer owes there. If you '
                + 'owe that VAT yourself, you need a registration in that country, and these books don\'t hold it.',
            vats: [{ rate: 0, categoryCode: 'AE' }]
        }
    ],
    proposedKind: 'SERVICE_TO_EU',
    isRequired: true
};

const SOLD_IN_GERMANY: VatSaleKindModel = {
    name: 'TAXED_HERE',
    displayName: 'Something taxed in Germany',
    description: 'Anything you do or hand over in Germany. You charge German VAT on it.',
    vats: [19, 7].map(rate => ({ rate, categoryCode: 'S', kind: 'TAXED_HERE' }))
};

/**
 * What the api asks about an item for a business in another EU country.
 */
export const VAT_ITEM_QUESTION_ABROAD: VatSaleQuestionModel = {
    question: 'What did you sell?',
    kinds: [
        {
            name: 'SERVICE_TO_EU',
            displayName: 'A service',
            description: 'Such as software, hosting, advertising or advice for a business. The customer owes the VAT in its country. You state it in the '
                + 'advance return and in the EU sales list.',
            vats: [{ rate: 0, categoryCode: 'AE', exemptionReason: 'Steuerschuldnerschaft des Leistungsempfängers (reverse charge)', kind: 'SERVICE_TO_EU' }],
            vatNumberRule: VatNumberRule.EVIDENCE
        },
        SOLD_IN_GERMANY
    ],
    proposedKind: 'SERVICE_TO_EU',
    isRequired: true
};

/**
 * What the api asks about an item for a customer in the country of the company.
 */
export const VAT_ITEM_QUESTION_AT_HOME: VatSaleQuestionModel = {
    question: 'What did you sell?',
    kinds: [
        SOLD_IN_GERMANY,
        {
            name: 'CUSTOMER_OWES',
            displayName: 'Work in Germany whose VAT the customer owes',
            description: 'Building work for a company that does building work itself, cleaning of buildings for a cleaning company, or scrap metal.',
            vats: [{ rate: 0, categoryCode: 'AE', exemptionReason: 'Steuerschuldnerschaft des Leistungsempfängers (reverse charge)', kind: 'CUSTOMER_OWES' }]
        }
    ],
    proposedKind: 'TAXED_HERE',
    isRequired: false
};

/**
 * The open question what was sold with an invoice without VAT.
 */
export const VAT_UNCLEAR_SALE_QUESTION: VatQuestionModel = {
    kind: VatQuestionKind.SALE,
    entryId: null,
    accountId: null,
    expenseId: null,
    invoiceId: 'b0000001-0000-4000-8000-000000000041',
    replaceableInvoiceNumbers: [],
    statementProblem: null,
    rate: null,
    message: 'The invoice RE-2026-0041 charges no VAT on "Hosting", "Building", and doesn\'t say what was sold. Say what it was, as the VAT returns state it by that.'
};

/**
 * What the api asks about that invoice.
 */
export const VAT_INVOICE_SALE_QUESTION: VatInvoiceSaleQuestionModel = {
    items: [
        { name: 'Hosting', amount: 1, amountUnit: { displayName: 'Month', code: 'MON' }, vat: { rate: 0, categoryCode: 'AE' }, price: 200 },
        { name: 'Building', amount: 1, amountUnit: { displayName: 'Piece', code: 'H87' }, vat: { rate: 0, categoryCode: 'AE' }, price: 5000 }
    ],
    question: VAT_SALE_QUESTION
};

/**
 * The answer that the first item is a service and the second one work abroad.
 */
export const VAT_INVOICE_KINDS: VatInvoiceKindsModel = {
    id: 'b0000001-0000-4000-8000-000000000042',
    tenantId: TENANT_ID,
    invoiceId: 'b0000001-0000-4000-8000-000000000041',
    kinds: ['SERVICE_TO_EU', 'WORK_IN_EU'],
    confirmedAt: new Date('2026-05-04T08:00:00.000Z')
};

/**
 * The open questions about the VAT IDs of customers abroad: one that isn't valid, which an explanation settles, and one of goods, which
 * only another invoice settles.
 */
export const VAT_NUMBER_QUESTIONS: VatQuestionModel[] = [
    {
        kind: VatQuestionKind.VAT_NUMBER,
        entryId: null,
        accountId: null,
        expenseId: null,
        invoiceId: 'b0000001-0000-4000-8000-000000000043',
        vatNumberCheckId: 'b0000001-0000-4000-8000-000000000044',
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'The invoice RE-2026-0043 charges no VAT, and the VAT ID ATU12345678 of its customer isn\'t valid. If it is wrong, cancel the invoice and issue it again with the right one. Otherwise, say why the customer is a business all the same.'
    },
    {
        kind: VatQuestionKind.VAT_NUMBER,
        entryId: null,
        accountId: null,
        expenseId: null,
        invoiceId: 'b0000001-0000-4000-8000-000000000045',
        vatNumberCheckId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'The invoice RE-2026-0045 charges no VAT, and the VAT ID ATU87654321 of its customer isn\'t valid. Cancel it, and issue it again with the right VAT ID or with VAT.'
    }
];

/**
 * The open questions about VAT IDs customers tell later: of an invoice, and of an entry posted by hand.
 */
export const VAT_SALE_NUMBER_QUESTIONS: VatQuestionModel[] = [
    {
        kind: VatQuestionKind.SALE_VAT_NUMBER,
        entryId: null,
        accountId: null,
        expenseId: null,
        invoiceId: 'b0000001-0000-4000-8000-000000000046',
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'The invoice RE-2027-0046 is a service for a business in another EU country, and no valid VAT ID of the customer is known, so the EU sales list lacks it. Ask the customer for it and enter it, § 18a (7) UStG.'
    },
    {
        kind: VatQuestionKind.SALE_VAT_NUMBER,
        entryId: 'b0000001-0000-4000-8000-000000000047',
        accountId: null,
        expenseId: null,
        invoiceId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'The entry 12 of 2027 is a service for a business in another EU country, and no valid VAT ID of the customer is known, so the EU sales list lacks it. Ask the customer for it and enter it, § 18a (7) UStG.'
    }
];

/**
 * The VAT ID the customer of the invoice told.
 */
export const VAT_SALE_NUMBER: VatSaleNumberModel = {
    id: 'b0000001-0000-4000-8000-000000000048',
    tenantId: TENANT_ID,
    saleId: 'b0000001-0000-4000-8000-000000000046',
    vatNumber: 'ATU12345678',
    confirmedAt: new Date('2027-02-04T08:00:00.000Z')
};

/**
 * The check of the first one once it is explained.
 */
export const VAT_NUMBER_CHECK: VatNumberCheckDetailsModel = {
    id: 'b0000001-0000-4000-8000-000000000044',
    tenantId: TENANT_ID,
    invoiceId: 'b0000001-0000-4000-8000-000000000043',
    rule: VatNumberRule.EVIDENCE,
    neededOn: new Date('2026-04-30T00:00:00.000Z'),
    vatNumber: 'ATU12345678',
    companyVatNumber: 'DE123456789',
    name: 'Muster GmbH',
    street: 'Ringstraße 1',
    postcode: '1010',
    city: 'Wien',
    checkedAt: new Date('2026-05-04T08:00:00.000Z'),
    result: VatNumberResult.INVALID,
    nameMatch: null,
    streetMatch: null,
    postcodeMatch: null,
    cityMatch: null,
    validFrom: new Date('2026-05-01T00:00:00.000Z'),
    validUntil: null,
    answer: '{"status":"evatr-2001"}',
    explanation: 'Founded in March, the VAT ID is applied for',
    problem: null,
    isExplainable: false
};

/**
 * The check of a VAT ID that isn't valid while a customer is entered, before anyone explained it.
 */
export const VAT_NUMBER_CHECK_INVALID: VatNumberCheckDetailsModel = {
    ...VAT_NUMBER_CHECK,
    invoiceId: null,
    rule: null,
    neededOn: null,
    explanation: null,
    problem: 'The VAT ID ATU12345678 of the customer isn\'t valid. Correct it, or say why the customer is a business all the same.',
    isExplainable: true
};

/**
 * What was received on the day a small business exceeded its limit, by bank and in cash, so that nothing says in which order.
 */
export const UNORDERED_PAYMENTS: VatMethodPaymentModel[] = [
    { id: 'b0000001-0000-4000-8000-000000000061', text: 'Invoice 2026-041', amount: '2380' },
    { id: 'b0000001-0000-4000-8000-000000000062', text: 'Cash sale, receipt 118', amount: '450.5' }
];

/**
 * What owing the VAT by invoices from the start of 2026 on does: the VAT of the first three months, and the questions it
 * leaves open.
 */
export const VAT_METHOD_PREVIEW: VatMethodPreviewModel = {
    needsBefore: false,
    unorderedPayments: [],
    recordedEntries: 14,
    correctingEntries: 2,
    months: [
        { month: day('2026-01-01'), outputTax: '570', inputTax: '86.45' },
        { month: day('2026-02-01'), outputTax: '-190', inputTax: '20.4' },
        { month: day('2026-03-01'), outputTax: '380', inputTax: '41.8' }
    ],
    questions: VAT_QUESTIONS,
    draftIds: [],
    recurringInvoiceIds: []
};

/**
 * The questions about invoices whose VAT is stated wrongly since a small business charges VAT: one that says there is none,
 * one that states some for work done while there was none, and one whose reason for none is unclear.
 */
export const VAT_STATEMENT_QUESTIONS: VatQuestionModel[] = [
    {
        kind: VatQuestionKind.INVOICE_VAT,
        entryId: null,
        accountId: null,
        expenseId: null,
        invoiceId: 'b0000001-0000-4000-8000-000000000031',
        replaceableInvoiceNumbers: [],
        statementProblem: VatStatementProblem.NO_VAT_STATED,
        rate: null,
        message: 'The invoice RE-2026-0031 says that you charge no VAT, while you do for work done on 2026-05-20. Issue a corrected invoice in place of it.'
    },
    {
        kind: VatQuestionKind.INVOICE_VAT,
        entryId: null,
        accountId: null,
        expenseId: null,
        invoiceId: 'b0000001-0000-4000-8000-000000000032',
        replaceableInvoiceNumbers: [],
        statementProblem: VatStatementProblem.VAT_STATED,
        rate: null,
        message: 'The invoice RE-2026-0032 states VAT, while you charge none for work done on 2026-04-30. Issue a corrected invoice in place of it.'
    },
    {
        kind: VatQuestionKind.INVOICE_VAT,
        entryId: ENTRY_IDS.invoice,
        accountId: null,
        expenseId: null,
        invoiceId: 'b0000001-0000-4000-8000-000000000033',
        replaceableInvoiceNumbers: [],
        statementProblem: VatStatementProblem.REASON_UNCLEAR,
        rate: null,
        message: 'The invoice RE-2026-0033 states no VAT, and its reason names no provision the work is exempt by. Say that it is exempt if it is. Otherwise issue a corrected invoice in place of it, as you charge VAT for work done on 2026-05-20.'
    }
];

const START_OF_VAT: Date = day('2026-05-12');
const LIMIT_REASON: string = 'You received more than €100,000.00 in 2026, so you charge VAT from 2026-05-12 on, the day of the payment that exceeded this limit, § 19 (1) UStG.';

/**
 * What to write to the tax office to owe the VAT by payments, as the api words it in German.
 */
export const VAT_APPLICATION: string = [
    'Antrag auf Berechnung der Umsatzsteuer nach vereinnahmten Entgelten',
    'Hiermit wird beantragt, die Umsatzsteuer ab dem 12.05.2026 nach vereinnahmten Entgelten zu berechnen, § 20 Satz 1 Nr. 1 UStG.',
    'Der Gesamtumsatz (§ 19 Abs. 2 UStG) des Kalenderjahres 2025 betrug 18.400,00 €.'
].join('\n\n');

/**
 * The changes of a small business that received more than its limit in May 2026: it charges VAT since, by payments, which it
 * applies for, or by invoices.
 */
export const DUE_VAT_OFFERS: VatMethodOfferModel[] = [
    {
        method: VatMethod.RECEIVED,
        validFrom: START_OF_VAT,
        before: VatMethod.NO_VAT,
        isDue: true,
        reason: LIMIT_REASON,
        problem: null,
        boundUntil: null,
        letter: VAT_APPLICATION
    },
    {
        method: VatMethod.INVOICED,
        validFrom: START_OF_VAT,
        before: VatMethod.NO_VAT,
        isDue: true,
        reason: LIMIT_REASON,
        problem: null,
        boundUntil: null,
        letter: null
    }
];

/**
 * The change a small business may make by choice, which binds it for five years.
 */
export const VAT_OFFERS_BY_CHOICE: VatMethodOfferModel[] = [
    {
        method: VatMethod.INVOICED,
        validFrom: day('2027-01-01'),
        before: VatMethod.NO_VAT,
        isDue: false,
        reason: 'You may charge VAT by choice, § 19 (3) UStG, to deduct the VAT of what you buy. The first return with VAT makes that choice.',
        problem: null,
        boundUntil: day('2031-12-31'),
        letter: null
    }
];

/**
 * The change of a company that charges VAT into a small business, which it can't make yet.
 */
export const REFUSED_VAT_OFFER: VatMethodOfferModel = {
    method: VatMethod.NO_VAT,
    validFrom: day('2027-01-01'),
    before: null,
    isDue: false,
    reason: 'A company that received no more than €25,000.00 in 2026 may charge no VAT as a small business, § 19 (1) UStG. It deducts no VAT of what it buys then.',
    problem: 'The company charges VAT by choice since 2025, which binds it for five calendar years, § 19 (3) UStG. It can charge none from 1 January 2030 on at the earliest.',
    boundUntil: null,
    letter: null
};

const STANDARD_VAT: VatModel = { rate: 19, categoryCode: 'S' };

/**
 * The reason an invoice of a small business states no VAT by.
 */
export const SMALL_BUSINESS_VAT: VatModel = { rate: 0, categoryCode: 'E', exemptionReason: 'No VAT is charged as a small business, § 19 (1) UStG.' };

/**
 * What an invoice of 1,190 without VAT states once it is corrected at the same total: 10 hours at 80 and a month of hosting
 * at 200 before VAT, 1,000 in total, with 190 of VAT. 476 of it are paid.
 */
export const INVOICE_CORRECTION_PREVIEW: VatInvoiceCorrectionPreviewModel = {
    items: [
        { name: 'Consulting', amount: 10, amountUnit: { displayName: 'Hours', code: 'HUR' }, vat: STANDARD_VAT, price: 80 },
        { name: 'Hosting', amount: 1, amountUnit: { displayName: 'Month', code: 'MON' }, vat: STANDARD_VAT, price: 200 }
    ],
    vatOptions: [STANDARD_VAT, { rate: 7, categoryCode: 'S' }, { rate: 0, categoryCode: 'E' }],
    kinds: [],
    textBeforeItems: ['Thank you for your order.'],
    textAfterItems: ['Please pay within 14 days.', 'This invoice replaces the invoice RE-2026-0031.'],
    previousTotal: '1190',
    total: '1190',
    tax: '190',
    paid: '476'
};

/**
 * The same with the VAT on top of 1,190: 226.10 of VAT, 1,416.10 in total.
 */
export const INVOICE_CORRECTION_ON_TOP: VatInvoiceCorrectionPreviewModel = {
    ...INVOICE_CORRECTION_PREVIEW,
    items: INVOICE_CORRECTION_PREVIEW.items.map(item => ({ ...item, price: item.price * 1.19 })),
    total: '1416.1',
    tax: '226.1'
};

/**
 * What an invoice of 1,190 with VAT states once it is corrected without any at the same total, 1,190, all of it paid. A
 * small business has one VAT to state.
 */
export const INVOICE_CORRECTION_WITHOUT_VAT: VatInvoiceCorrectionPreviewModel = {
    ...INVOICE_CORRECTION_ON_TOP,
    items: INVOICE_CORRECTION_ON_TOP.items.map(item => ({ ...item, vat: SMALL_BUSINESS_VAT })),
    vatOptions: [SMALL_BUSINESS_VAT],
    textAfterItems: ['Please pay within 14 days.', 'This invoice replaces the invoice RE-2026-0032.'],
    total: '1190',
    tax: '0',
    paid: '1190'
};

const SERVICE_TO_EU_VAT: VatModel = {
    rate: 0,
    categoryCode: 'AE',
    exemptionReason: 'Steuerschuldnerschaft des Leistungsempfängers (reverse charge)',
    kind: 'SERVICE_TO_EU'
};

/**
 * What that invoice states for a business in another EU country, whose 1,190 are for services it owes the VAT of itself. What
 * is taxed in Germany after all can be chosen as well.
 */
export const INVOICE_CORRECTION_ABROAD: VatInvoiceCorrectionPreviewModel = {
    ...INVOICE_CORRECTION_ON_TOP,
    items: INVOICE_CORRECTION_ON_TOP.items.map(item => ({ ...item, vat: SERVICE_TO_EU_VAT })),
    vatOptions: [
        SERVICE_TO_EU_VAT,
        { ...STANDARD_VAT, kind: 'TAXED_HERE' },
        { rate: 0, categoryCode: 'E', kind: 'TAXED_HERE' },
        { ...SERVICE_TO_EU_VAT, kind: 'WORK_IN_EU' }
    ],
    kinds: [
        ...VAT_SALE_QUESTION.kinds,
        {
            name: 'TAXED_HERE',
            displayName: 'Something taxed in Germany',
            description: 'Work on land or a building in Germany, food in a restaurant, a ticket for an event in Germany, a vehicle rented for up to 30 '
                + 'days, or goods that stay in Germany. You charge German VAT on it.',
            vats: [STANDARD_VAT]
        }
    ],
    total: '1190',
    tax: '0',
    paid: '0'
};

/**
 * The invoice issued in place of one that stated its VAT wrongly.
 */
export const CORRECTED_INVOICE: InvoiceModel = {
    id: 'b0000001-0000-4000-8000-000000000034',
    tenantId: TENANT_ID,
    number: 'RE-2026-0034',
    items: INVOICE_CORRECTION_PREVIEW.items,
    date: day('2026-06-10'),
    performanceDate: day('2026-05-20'),
    performancePeriod: null,
    dueDate: day('2026-06-24'),
    customerAddressData: {
        formOfAddress: '',
        firstName: '',
        lastName: '',
        street: 'Example Street',
        number: '1',
        postcode: '12345',
        city: 'Example Town',
        countryId: 'DE',
        company: true,
        companyName: 'Example Ltd.'
    },
    textBeforeItems: INVOICE_CORRECTION_PREVIEW.textBeforeItems,
    textAfterItems: INVOICE_CORRECTION_PREVIEW.textAfterItems,
    currency: 'EUR',
    type: InvoiceType.INVOICE,
    precedingInvoices: null,
    replacedInvoices: [{ number: 'RE-2026-0031', date: day('2026-05-21') }],
    issuedAt: new Date('2026-06-10T08:00:00.000Z'),
    selfBilled: null
};

const MACHINE_NAME: string = 'Milling machine';
const MACHINE_BOUGHT: Date = day('2025-03-10');

/**
 * A machine a small business bought before it charged VAT, whose expense isn't in the books.
 */
export const MACHINE_ASSET: FixedAssetDetailsModel = {
    ...DESK_ASSET,
    id: 'f0000001-0000-4000-8000-000000000004',
    name: MACHINE_NAME,
    acquisitionDate: MACHINE_BOUGHT,
    cost: '11900',
    usefulLifeMonths: 96,
    disposalDate: null,
    depreciated: '2603.13',
    bookValue: '9296.87'
};

/**
 * What the books know of that machine: neither its VAT nor what of it was deducted.
 */
export const MACHINE_INPUT_TAX_PROPOSAL: InputTaxObjectProposalModel = {
    name: MACHINE_NAME,
    kind: InputTaxObjectKind.LASTING,
    fixedAssetId: MACHINE_ASSET.id,
    expenseId: null,
    tax: null,
    deducted: null,
    quantity: 1,
    firstUsedOn: MACHINE_BOUGHT,
    usefulLifeMonths: null,
    leftOn: null,
    end: null
};

/**
 * What the books know of goods bought with a recorded expense, which doesn't say how many they are.
 */
export const GOODS_INPUT_TAX_PROPOSAL: InputTaxObjectProposalModel = {
    name: 'Sample Stationery Inc., SS-118',
    kind: InputTaxObjectKind.SINGLE_USE,
    fixedAssetId: null,
    expenseId: EXPENSE_IDS.recorded,
    tax: '2280',
    deducted: '0',
    quantity: null,
    firstUsedOn: null,
    usefulLifeMonths: null,
    leftOn: null,
    end: null
};

/**
 * The ids of the list of the input tax to correct.
 */
export const INPUT_TAX_OBJECT_IDS: Record<'machine' | 'van' | 'servers', string> = {
    machine: 'a1000001-0000-4000-8000-000000000001',
    van: 'a1000001-0000-4000-8000-000000000002',
    servers: 'a1000001-0000-4000-8000-000000000003'
};

/**
 * The machine on the list, whose 1,900 of VAT nothing was deducted of. The company charges VAT from 12 May 2026 on, so of
 * the 60 months from March 2025 on it deducts a 60th for each from May 2026 on: 8 in 2026, 12 in each year after it and 2 in
 * 2030.
 */
export const MACHINE_INPUT_TAX: InputTaxObjectDetailsModel = {
    id: INPUT_TAX_OBJECT_IDS.machine,
    tenantId: TENANT_ID,
    name: MACHINE_NAME,
    kind: InputTaxObjectKind.LASTING,
    fixedAssetId: MACHINE_ASSET.id,
    expenseId: null,
    tax: '1900',
    deducted: '0',
    quantity: 1,
    firstUsedOn: MACHINE_BOUGHT,
    usefulLifeMonths: null,
    leftOn: null,
    end: null,
    goneOn: null,
    correctedUntil: day('2030-02-28'),
    corrections: [
        { year: 2026, owedOn: day(END_2026), tax: '253.33', isPosted: true },
        { year: 2027, owedOn: day('2027-12-31'), tax: '380', isPosted: false },
        { year: 2028, owedOn: day('2028-12-31'), tax: '380', isPosted: false },
        { year: 2029, owedOn: day('2029-12-31'), tax: '380', isPosted: false },
        { year: 2030, owedOn: day('2030-12-31'), tax: '63.33', isPosted: false }
    ]
};

/**
 * A van that isn't in the register of the fixed assets, used since June 2024 and sold with VAT in August 2026: a 60th of its
 * 5,700 of VAT is deducted for each month from May 2026 up to May 2029, 37 of them.
 */
export const VAN_INPUT_TAX: InputTaxObjectDetailsModel = {
    id: INPUT_TAX_OBJECT_IDS.van,
    tenantId: TENANT_ID,
    name: 'Van',
    kind: InputTaxObjectKind.LASTING,
    fixedAssetId: null,
    expenseId: EXPENSE_IDS.corrected,
    tax: '5700',
    deducted: '0',
    quantity: 1,
    firstUsedOn: day('2024-06-03'),
    usefulLifeMonths: null,
    leftOn: day('2026-08-20'),
    end: InputTaxObjectEnd.SOLD,
    goneOn: day('2026-08-20'),
    correctedUntil: day('2029-05-31'),
    corrections: [{ year: 2026, owedOn: day('2026-08-31'), tax: '3515', isPosted: true }]
};

/**
 * Two servers bought to be sold, which are still there.
 */
export const SERVERS_INPUT_TAX: InputTaxObjectDetailsModel = {
    id: INPUT_TAX_OBJECT_IDS.servers,
    tenantId: TENANT_ID,
    name: 'Servers to sell',
    kind: InputTaxObjectKind.SINGLE_USE,
    fixedAssetId: null,
    expenseId: EXPENSE_IDS.recorded,
    tax: '1140',
    deducted: '0',
    quantity: 2,
    firstUsedOn: null,
    usefulLifeMonths: null,
    leftOn: null,
    end: null,
    goneOn: null,
    correctedUntil: null,
    corrections: []
};

/**
 * The list of the input tax to correct, by name.
 */
export const INPUT_TAX_OBJECTS: InputTaxObjectDetailsModel[] = [MACHINE_INPUT_TAX, SERVERS_INPUT_TAX, VAN_INPUT_TAX];

/**
 * The questions about the input tax to correct: a fixed asset and goods that aren't on the list, and a van on it whose
 * expense was corrected since.
 */
export const INPUT_TAX_QUESTIONS: VatQuestionModel[] = [
    {
        kind: VatQuestionKind.INPUT_TAX,
        entryId: null,
        accountId: null,
        expenseId: null,
        invoiceId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        fixedAssetId: MACHINE_ASSET.id,
        rate: null,
        message: 'The fixed asset Milling machine is used otherwise than its input tax was deducted for. Add it to the list of the input tax to correct, so that the returns state what you may deduct later or pay back.'
    },
    {
        kind: VatQuestionKind.INPUT_TAX,
        entryId: null,
        accountId: null,
        expenseId: EXPENSE_IDS.recorded,
        invoiceId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        rate: null,
        message: 'The expense SS-118 of Sample Stationery Inc. is for goods bought before the company changed whether it charges VAT. Add them to the list of the input tax to correct, with the day they were sold or used up, or without one while you have them. Each thing counts for itself, so enter how many there are and the VAT of one of them.'
    },
    {
        kind: VatQuestionKind.INPUT_TAX,
        entryId: null,
        accountId: null,
        expenseId: EXPENSE_IDS.corrected,
        invoiceId: null,
        replaceableInvoiceNumbers: [],
        statementProblem: null,
        inputTaxObjectId: INPUT_TAX_OBJECT_IDS.van,
        rate: null,
        message: 'The expense Van was bought with was corrected since. Check its VAT in the list of the input tax to correct, and name the new expense there.'
    }
];