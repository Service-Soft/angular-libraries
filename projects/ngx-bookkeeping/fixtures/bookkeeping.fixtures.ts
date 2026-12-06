/* eslint-disable unicorn/no-null -- the api answers null for every value a row doesn't have, which the fixtures mirror */
import { BookkeepingAccountAmountModel, BookkeepingAccountModel, BookkeepingAccountType, BookkeepingClosingProposalModel, BookkeepingLedgerLineModel, BookkeepingLedgerReportModel, BookkeepingSettingsModel, BookkeepingStatementFormChoicesModel, BookkeepingStatementModel, BookkeepingStatementPositionModel, BookkeepingStatementType, BookkeepingTrialBalanceModel, ExpenseDataModel, ExpenseModel, FiscalYearModel, JournalEntryDetailsModel, JournalEntryLineModel, JournalEntryModel, JournalEntryPageModel, PaginationResult } from 'zibri-contract';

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
 * The closed fiscal year 2025, the first of the books.
 */
export const FISCAL_YEAR_2025: FiscalYearModel = {
    id: FISCAL_YEAR_IDS.year2025,
    tenantId: TENANT_ID,
    start: day('2025-01-01'),
    end: day(END_2025),
    closedAt: new Date('2026-02-15T10:00:00.000Z'),
    conformances: null,
    averageEmployees: 1,
    balanceSheetNote: 'Haftungsverhältnisse nach § 268 Abs. 7 HGB bestehen nicht.',
    founded: true,
    previousSizeClass: null,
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
    averageEmployees: null,
    balanceSheetNote: null,
    founded: null,
    previousSizeClass: null,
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
export const EXPENSE_IDS: Record<'draft' | 'recorded' | 'corrected' | 'correction' | 'receipt', string> = {
    draft: 'c0000001-0000-4000-8000-000000000001',
    recorded: 'c0000001-0000-4000-8000-000000000002',
    corrected: 'c0000001-0000-4000-8000-000000000003',
    correction: 'c0000001-0000-4000-8000-000000000004',
    receipt: 'c0000001-0000-4000-8000-000000000005'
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
    totals: [{ rate: 19, net: '1000', tax: '190' }],
    currency: 'EUR',
    accountId: ACCOUNT_IDS.rent,
    receiptId: EXPENSE_IDS.receipt,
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
    totals: [{ rate: 19, net: '1000.00', tax: '190.00' }],
    currency: 'EUR',
    accountId: ACCOUNT_IDS.rent,
    receiptId: null
};

/**
 * What the api sends: json, whose dates are strings.
 * @param value - A model of the fixtures.
 * @returns The value as json parses it.
 */
export function toJson(value: unknown): object {
    return JSON.parse(JSON.stringify(value)) as object;
}