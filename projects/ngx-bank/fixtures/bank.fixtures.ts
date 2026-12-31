/* eslint-disable unicorn/no-null -- the api answers null for every value a row doesn't have, which the fixtures mirror */
import { BankConfigChanges } from '@service-soft/ngx-bank/api';
import { ApprovalActorKind, ApprovalDecisionType, ApprovalRequestDetailsModel, ApprovalRequestModel, ApprovalRequestStatus, BankAccountModel, BankMatchInputModel, BankMatchModel, BankMatchReason, BankMatchTargetType, BankStatementImportModel, BankStatementModel, BankTransactionDetailsModel, BankTransactionModel, BankTransactionSuggestionModel, BookkeepingAccountModel, BookkeepingAccountType, ExpenseModel, InvoiceModel, InvoiceType, UstgPaymentKind, VatCase, VatPaymentQuestionModel } from 'zibri-contract';

// The bank accounts of a small company as the bank routes of zibri answer them: a business account with the statements
// of October and November 2026, and a reserve account without any. November holds a payment of an invoice the api
// suggests, a deposit of share capital it suggests booking against an account, a payment of another invoice that is
// matched in part and whose rest the api suggests with a payment difference, the rent whose match was reversed, a
// payment a cent short that is matched with a payment difference, and a fee nothing is suggested for. The invoices,
// the expense and the accounts of the books they are matched with are those the invoicing and the bookkeeping routes
// answer. The balances add up like the statements they stand for. Amounts are decimal strings without trailing zeros
// and days are midnight UTC, as the api writes them. Specs and stories send them through json first, like the api
// does, so the views read their dates as the strings of json.

/**
 * The url the specs and stories have the bank routes at.
 */
export const BANK_BASE_URL: string = '/api/bank';

/**
 * The url the specs and stories have the approval request routes at.
 */
export const APPROVAL_REQUESTS_BASE_URL: string = '/api/approval-requests';

/**
 * The url the specs and stories have the invoicing routes at.
 */
export const INVOICING_BASE_URL: string = '/api/invoicing';

/**
 * The url the specs and stories have the bookkeeping routes at.
 */
export const BOOKKEEPING_BASE_URL: string = '/api/bookkeeping';

/**
 * The urls of the bank, invoicing and bookkeeping routes, as provideBankConfig takes them.
 */
export const BANK_URLS: BankConfigChanges = {
    baseUrl: BANK_BASE_URL,
    invoicingUrl: INVOICING_BASE_URL,
    bookkeepingUrl: BOOKKEEPING_BASE_URL
};

const TENANT_ID: string = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const USER_ID: string = '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b';
const EUR: string = 'EUR';
const EXAMPLE_LTD: string = 'Example Ltd.';
const EXAMPLE_LTD_IBAN: string = 'AT611904300234573201';

/**
 * Gets a day of the bank, as the api holds it.
 * @param iso - The day, like '2026-11-30'.
 * @returns The day at midnight UTC.
 */
function day(iso: string): Date {
    return new Date(`${iso}T00:00:00.000Z`);
}

/**
 * The ids of the rows of the fixtures, by what they are.
 */
export const IDS: Record<
    'business' | 'reserve' | 'statement10' | 'statement11' | 'invoicePayment' | 'partialPayment' | 'rent' | 'capital' | 'fee'
    | 'shortPayment' | 'partialMatch' | 'rentMatch' | 'rentReversal' | 'shortMatch' | 'invoiceSuggestion'
    | 'capitalSuggestion' | 'partialSuggestion' | 'invoice7' | 'invoice5' | 'invoice6' | 'rentExpense' | 'capitalAccount'
    | 'transitAccount' | 'closedAccount' | 'feesAccount' | 'assetSalesAccount' | 'cardPayment' | 'softwareExpense' | 'cardMatch',
    string
> = {
    business: 'a1000000-0000-4000-8000-000000000001',
    reserve: 'a1000000-0000-4000-8000-000000000002',
    statement10: 'b2000000-0000-4000-8000-000000000010',
    statement11: 'b2000000-0000-4000-8000-000000000011',
    invoicePayment: 'c3000000-0000-4000-8000-000000000001',
    partialPayment: 'c3000000-0000-4000-8000-000000000002',
    rent: 'c3000000-0000-4000-8000-000000000003',
    capital: 'c3000000-0000-4000-8000-000000000004',
    fee: 'c3000000-0000-4000-8000-000000000005',
    shortPayment: 'c3000000-0000-4000-8000-000000000006',
    partialMatch: 'd4000000-0000-4000-8000-000000000001',
    rentMatch: 'd4000000-0000-4000-8000-000000000002',
    rentReversal: 'd4000000-0000-4000-8000-000000000003',
    shortMatch: 'd4000000-0000-4000-8000-000000000004',
    invoiceSuggestion: 'e5000000-0000-4000-8000-000000000001',
    capitalSuggestion: 'e5000000-0000-4000-8000-000000000002',
    partialSuggestion: 'e5000000-0000-4000-8000-000000000003',
    invoice7: 'f6000000-0000-4000-8000-000000000007',
    invoice5: 'f6000000-0000-4000-8000-000000000005',
    invoice6: 'f6000000-0000-4000-8000-000000000006',
    rentExpense: 'f6000000-0000-4000-8000-0000000000e1',
    capitalAccount: 'f6000000-0000-4000-8000-0000000000a1',
    transitAccount: 'f6000000-0000-4000-8000-0000000000a2',
    closedAccount: 'f6000000-0000-4000-8000-0000000000a3',
    feesAccount: 'f6000000-0000-4000-8000-0000000000a4',
    assetSalesAccount: 'f6000000-0000-4000-8000-0000000000a5',
    cardPayment: 'c3000000-0000-4000-8000-000000000007',
    softwareExpense: 'f6000000-0000-4000-8000-0000000000e2',
    cardMatch: 'd4000000-0000-4000-8000-000000000005'
};

/**
 * The business account, in euro.
 */
export const BUSINESS_ACCOUNT: BankAccountModel = {
    id: IDS.business,
    tenantId: TENANT_ID,
    iban: 'DE89370400440532013000',
    name: 'Business account',
    currency: EUR,
    closedAt: null
};

/**
 * The reserve account, without a statement.
 */
export const RESERVE_ACCOUNT: BankAccountModel = {
    id: IDS.reserve,
    tenantId: TENANT_ID,
    iban: 'DE02120300000000202051',
    name: 'Reserve account',
    currency: EUR,
    closedAt: null
};

/**
 * The accounts, by name.
 */
export const ACCOUNTS: BankAccountModel[] = [BUSINESS_ACCOUNT, RESERVE_ACCOUNT];

/**
 * The accounts with the reserve account closed, so only the business account is in use.
 */
export const ACCOUNTS_ONE_IN_USE: BankAccountModel[] = [BUSINESS_ACCOUNT, { ...RESERVE_ACCOUNT, closedAt: day('2025-12-31') }];

/**
 * Creates a statement of the business account.
 * @param id - Its id.
 * @param sequence - The number the bank counts it with.
 * @param month - The month it covers, like '2026-11'.
 * @param lastDay - The last day of the month.
 * @param balances - Its opening and closing balance.
 * @returns The statement.
 */
function createStatement(id: string, sequence: number, month: string, lastDay: string, balances: [string, string]): BankStatementModel {
    return {
        id,
        tenantId: TENANT_ID,
        chainSequence: sequence,
        chainHash: `hash-${sequence}`,
        retainUntil: new Date('2034-12-31T23:00:00.000Z'),
        archivedFiles: [{ id: `file-${sequence}`, sha256: 'a3f1c2d4e5b6a7980f1e2d3c4b5a69788f7e6d5c4b3a29180f1e2d3c4b5a6978', copies: [] }],
        accountId: IDS.business,
        bankStatementId: `S-2026-0${sequence}`,
        electronicSequenceNumber: sequence,
        issuedAt: day(lastDay),
        periodStart: day(`${month}-01`),
        periodEnd: day(lastDay),
        openingBalance: balances[0],
        openingBalanceDate: day(`${month}-01`),
        closingBalance: balances[1],
        closingBalanceDate: day(lastDay),
        currency: EUR,
        format: 'camt.053.001.08',
        file: { name: `statement-${month}.xml`, mimeType: 'application/xml', size: 4812, url: null },
        importedAt: new Date(`${lastDay}T08:00:00.000Z`),
        importedBy: USER_ID
    };
}

/**
 * The statement of October.
 */
export const OCTOBER: BankStatementModel = createStatement(IDS.statement10, 10, '2026-10', '2026-10-31', ['8000', '10000']);

/**
 * The statement of November, which holds every transaction of the fixtures.
 */
export const NOVEMBER: BankStatementModel = createStatement(IDS.statement11, 11, '2026-11', '2026-11-30', ['10000', '37320.09']);

/**
 * The statements of the business account, the latest period first.
 */
export const STATEMENTS: BankStatementModel[] = [NOVEMBER, OCTOBER];

/**
 * Creates a transaction of the statement of November.
 * @param id - Its id.
 * @param booked - The day it was booked on, like '2026-11-11'.
 * @param amount - Its amount, negative for money paid.
 * @param counterpartyName - Who paid or was paid, or null.
 * @param remittanceInformation - The text the payer gave it.
 * @returns The transaction.
 */
function createTransaction(
    id: string,
    booked: string,
    amount: string,
    counterpartyName: string | null,
    remittanceInformation: string
): BankTransactionModel {
    return {
        id,
        tenantId: TENANT_ID,
        accountId: IDS.business,
        statementId: IDS.statement11,
        bookingDate: day(booked),
        valueDate: day(booked),
        amount,
        currency: EUR,
        counterpartyName,
        counterpartyIban: null,
        remittanceInformation,
        endToEndId: null,
        mandateId: null,
        creditorId: null,
        bankReference: `REF-${id.slice(-4)}`,
        deduplicationKey: `REF-${id.slice(-4)}`
    };
}

/**
 * A payment of invoice 2026-0007 in full, which the api suggests matching with it.
 */
export const INVOICE_PAYMENT: BankTransactionModel = {
    ...createTransaction(IDS.invoicePayment, '2026-11-11', '1190', EXAMPLE_LTD, 'Invoice 2026-0007'),
    counterpartyIban: EXAMPLE_LTD_IBAN,
    endToEndId: 'E2E-2026-0007'
};

/**
 * A payment of 800 of which 500 are matched with invoice 2026-0005.
 */
export const PARTIAL_PAYMENT: BankTransactionModel = createTransaction(
    IDS.partialPayment,
    '2026-11-05',
    '800',
    'Sample Corp',
    'Invoice 2026-0005'
);

/**
 * The rent, whose match with its expense was reversed, so it is open again.
 */
export const RENT: BankTransactionModel = createTransaction(IDS.rent, '2026-11-03', '-850', 'Property management Miller', 'Rent November');

/**
 * A deposit of share capital, which the api suggests booking against the account of the share capital.
 */
export const CAPITAL: BankTransactionModel = createTransaction(IDS.capital, '2026-11-02', '25000', 'Jane Doe', 'Share capital deposit');

/**
 * A fee of the bank, nothing is suggested for.
 */
export const FEE: BankTransactionModel = createTransaction(IDS.fee, '2026-11-30', '-9.9', null, 'Account fee November');

/**
 * A payment of invoice 2026-0006 a cent short, matched with a payment difference.
 */
export const SHORT_PAYMENT: BankTransactionModel = createTransaction(
    IDS.shortPayment,
    '2026-11-20',
    '1189.99',
    EXAMPLE_LTD,
    'Invoice 2026-0006'
);

/**
 * The transactions of November, the latest booking first.
 */
export const TRANSACTIONS: BankTransactionModel[] = [FEE, SHORT_PAYMENT, INVOICE_PAYMENT, PARTIAL_PAYMENT, RENT, CAPITAL];

/**
 * The transactions of November with what of each its matches leave open, as `GET /transactions` answers them.
 */
export const TRANSACTION_DETAILS: BankTransactionDetailsModel[] = [
    { transaction: FEE, openAmount: '9.9', awaitingApproval: false },
    { transaction: SHORT_PAYMENT, openAmount: '0', awaitingApproval: false },
    // those of TRANSACTION_SUGGESTIONS
    { transaction: INVOICE_PAYMENT, openAmount: '1190', awaitingApproval: true },
    { transaction: PARTIAL_PAYMENT, openAmount: '300', awaitingApproval: true },
    { transaction: RENT, openAmount: '850', awaitingApproval: false },
    { transaction: CAPITAL, openAmount: '25000', awaitingApproval: true }
];

/**
 * Creates a match.
 * @param id - Its id.
 * @param transactionId - The id of its transaction.
 * @param target - The type and the id of its target.
 * @param amount - What it matches.
 * @param confirmedAt - When it was confirmed.
 * @returns The match, confirmed by the user of the fixtures.
 */
function createMatch(
    id: string,
    transactionId: string,
    target: [BankMatchTargetType, string],
    amount: string,
    confirmedAt: string
): BankMatchModel {
    return {
        id,
        tenantId: TENANT_ID,
        transactionId,
        targetType: target[0],
        targetId: target[1],
        amount,
        difference: null,
        currency: EUR,
        reversesMatchId: null,
        requestId: null,
        confirmedBy: USER_ID,
        confirmedByKind: ApprovalActorKind.USER,
        confirmedAt: new Date(confirmedAt)
    };
}

/**
 * The match of 500 of the partial payment with invoice 2026-0005.
 */
export const PARTIAL_MATCH: BankMatchModel = createMatch(
    IDS.partialMatch,
    IDS.partialPayment,
    [BankMatchTargetType.INVOICE, IDS.invoice5],
    '500',
    '2026-11-06T09:00:00.000Z'
);

/**
 * The match of the rent with its expense, approved by the policy of the confidence.
 */
export const RENT_MATCH: BankMatchModel = {
    ...createMatch(IDS.rentMatch, IDS.rent, [BankMatchTargetType.EXPENSE, IDS.rentExpense], '850', '2026-11-04T06:00:00.000Z'),
    confirmedBy: 'confidence-at-least-0.95',
    confirmedByKind: ApprovalActorKind.POLICY
};

/**
 * The reversal of the match of the rent.
 */
export const RENT_REVERSAL: BankMatchModel = {
    ...createMatch(IDS.rentReversal, IDS.rent, [BankMatchTargetType.EXPENSE, IDS.rentExpense], '-850', '2026-11-10T10:00:00.000Z'),
    reversesMatchId: IDS.rentMatch
};

/**
 * The match of the payment a cent short with invoice 2026-0006, which accepts the cent as paid.
 */
export const SHORT_MATCH: BankMatchModel = {
    ...createMatch(IDS.shortMatch, IDS.shortPayment, [BankMatchTargetType.INVOICE, IDS.invoice6], '1189.99', '2026-11-21T09:00:00.000Z'),
    difference: '0.01'
};

/**
 * The matches of every transaction, by the id of the transaction, the latest confirmed first.
 */
export const MATCHES: Record<string, BankMatchModel[]> = {
    [IDS.invoicePayment]: [],
    [IDS.partialPayment]: [PARTIAL_MATCH],
    [IDS.rent]: [RENT_REVERSAL, RENT_MATCH],
    [IDS.capital]: [],
    [IDS.fee]: [],
    [IDS.shortPayment]: [SHORT_MATCH]
};

/**
 * Creates a suggestion of the api, a pending approval request of the match action.
 * @param id - The id of the request.
 * @param input - What it runs with.
 * @param summary - What it does, for the reviewer.
 * @param reason - Why the api suggests it.
 * @returns The request.
 */
function createSuggestion(id: string, input: BankMatchInputModel, summary: string, reason: string): ApprovalRequestModel {
    return {
        id,
        tenantId: TENANT_ID,
        action: 'bank.match',
        input,
        reason,
        summary,
        changes: [{ entity: 'bank_match', id: null, changes: [{ key: 'amount', previousValue: null, newValue: input.amount }] }],
        preconditions: [],
        proposedBy: 'bank-matching',
        proposedByKind: ApprovalActorKind.SYSTEM,
        proposedAt: new Date('2026-11-30T08:00:00.000Z'),
        status: ApprovalRequestStatus.PENDING,
        expiresAt: new Date('2026-12-07T08:00:00.000Z')
    };
}

/**
 * Gets a suggestion as `GET /transactions/:id/suggestions` answers it.
 * @param request - Its approval request.
 * @param input - What the request runs with.
 * @param paymentDifference - What of the invoice approving it accepts as paid, or null for none.
 * @returns The suggestion.
 */
function toTransactionSuggestion(
    request: ApprovalRequestModel,
    input: BankMatchInputModel,
    paymentDifference: string | null
): BankTransactionSuggestionModel {
    return {
        requestId: request.id,
        targetType: input.targetType,
        targetId: input.targetId,
        amount: input.amount,
        confidence: input.confidence ?? null,
        reasons: input.reasons ?? [],
        paymentDifference,
        summary: request.summary
    };
}

const INVOICE_SUGGESTION_INPUT: BankMatchInputModel = {
    transactionId: IDS.invoicePayment,
    targetType: BankMatchTargetType.INVOICE,
    targetId: IDS.invoice7,
    amount: '1190',
    confidence: 0.85,
    reasons: [BankMatchReason.INVOICE_NUMBER, BankMatchReason.AMOUNT]
};

const CAPITAL_SUGGESTION_INPUT: BankMatchInputModel = {
    transactionId: IDS.capital,
    targetType: BankMatchTargetType.ACCOUNT,
    targetId: IDS.capitalAccount,
    amount: '25000',
    confidence: 1,
    reasons: [BankMatchReason.ACCOUNT_RULE]
};

const PARTIAL_SUGGESTION_INPUT: BankMatchInputModel = {
    transactionId: IDS.partialPayment,
    targetType: BankMatchTargetType.INVOICE,
    targetId: IDS.invoice5,
    amount: '300',
    confidence: 0.75,
    reasons: [BankMatchReason.INVOICE_NUMBER, BankMatchReason.COUNTERPARTY_NAME]
};

/**
 * The suggestion of matching the payment of invoice 2026-0007 with it.
 */
export const INVOICE_SUGGESTION: ApprovalRequestModel = createSuggestion(
    IDS.invoiceSuggestion,
    INVOICE_SUGGESTION_INPUT,
    'Match 1190 EUR paid by Example Ltd. on 2026-11-11 with the invoice 2026-0007.',
    'The payer names the invoice number. What is left of the transaction is what is left of the invoice.'
);

/**
 * The suggestion of booking the deposit of share capital against its account, which a person always confirms.
 */
export const CAPITAL_SUGGESTION: ApprovalRequestModel = createSuggestion(
    IDS.capitalSuggestion,
    CAPITAL_SUGGESTION_INPUT,
    'Match 25000 EUR of Jane Doe on 2026-11-02 with 0800 Subscribed capital.',
    'An account match rule names the counterparty and the text of the transaction.'
);

/**
 * The suggestion of matching the rest of the partial payment with invoice 2026-0005, which leaves a cent of it open.
 */
export const PARTIAL_SUGGESTION: ApprovalRequestModel = createSuggestion(
    IDS.partialSuggestion,
    PARTIAL_SUGGESTION_INPUT,
    'Match 300 EUR paid by Sample Corp on 2026-11-05 with the invoice 2026-0005.',
    'The payer names the invoice number. The payer has the name of the recipient of the invoice.'
);

/**
 * The pending suggestions as approval requests, which the review loads by their id.
 */
export const SUGGESTIONS: ApprovalRequestModel[] = [INVOICE_SUGGESTION, CAPITAL_SUGGESTION, PARTIAL_SUGGESTION];

/**
 * The pending suggestions of every transaction, by the id of the transaction, the most confident first.
 */
export const TRANSACTION_SUGGESTIONS: Record<string, BankTransactionSuggestionModel[]> = {
    [IDS.invoicePayment]: [toTransactionSuggestion(INVOICE_SUGGESTION, INVOICE_SUGGESTION_INPUT, null)],
    [IDS.capital]: [toTransactionSuggestion(CAPITAL_SUGGESTION, CAPITAL_SUGGESTION_INPUT, null)],
    [IDS.partialPayment]: [toTransactionSuggestion(PARTIAL_SUGGESTION, PARTIAL_SUGGESTION_INPUT, '0.01')]
};

/**
 * Creates an issued invoice of the company, to a company.
 * @param id - Its id.
 * @param number - Its number.
 * @param companyName - The company it is to.
 * @param price - The net price of its one item, taxed at 19 %.
 * @returns The invoice.
 */
function createInvoice(id: string, number: string, companyName: string, price: number): InvoiceModel {
    return {
        id,
        tenantId: TENANT_ID,
        number,
        items: [
            {
                name: 'Consulting',
                amount: 1,
                amountUnit: { displayName: 'Flat rate', code: 'C62' },
                vat: { rate: 19, categoryCode: 'S' },
                price
            }
        ],
        date: day('2026-10-28'),
        performanceDate: day('2026-10-28'),
        dueDate: day('2026-11-11'),
        customerAddressData: {
            formOfAddress: 'Mr',
            firstName: 'John',
            lastName: 'Smith',
            street: 'Main Street',
            number: '1',
            postcode: '10115',
            city: 'Berlin',
            countryId: 'DE',
            company: true,
            companyName
        },
        textBeforeItems: [],
        textAfterItems: [],
        currency: EUR,
        type: InvoiceType.INVOICE,
        precedingInvoices: null,
        issuedAt: new Date('2026-10-28T09:00:00.000Z')
    };
}

const INVOICE_7: InvoiceModel = createInvoice(IDS.invoice7, '2026-0007', EXAMPLE_LTD, 1000);

/**
 * Invoice 2026-0005, of 800.01, which 500 of the partial payment pay.
 */
const INVOICE_5: InvoiceModel = createInvoice(IDS.invoice5, '2026-0005', 'Sample Corp', 672.28);

const INVOICE_6: InvoiceModel = createInvoice(IDS.invoice6, '2026-0006', EXAMPLE_LTD, 1000);

/**
 * Every invoice the transactions are matched with, by its id: 2026-0007, 2026-0005, and 2026-0006, which the payment a
 * cent short paid.
 */
export const INVOICES: InvoiceModel[] = [INVOICE_7, INVOICE_5, INVOICE_6];

/**
 * The issued invoices with something open, as `GET /invoices?issued=true&open=true&type=INVOICE` answers them.
 */
export const OPEN_INVOICES: InvoiceModel[] = [INVOICE_7, INVOICE_5];

/**
 * The credit note of invoice 2026-0006, which was paid, so it is left to pay back, as
 * `GET /invoices?issued=true&open=true&type=CREDIT_NOTE` answers it.
 */
export const OPEN_CREDIT_NOTE: InvoiceModel = {
    ...INVOICE_6,
    id: 'a7000000-0000-4000-8000-0000000000c1',
    number: '2026-0006-C1',
    type: InvoiceType.CREDIT_NOTE,
    precedingInvoices: [{ number: INVOICE_6.number, date: INVOICE_6.date }]
};

/**
 * The expense of the rent of November, recorded.
 */
export const RENT_EXPENSE: ExpenseModel = {
    id: IDS.rentExpense,
    tenantId: TENANT_ID,
    supplier: { name: 'Property management Miller', address: null, vatId: null },
    documentNumber: 'R-2026-11',
    documentDate: day('2026-11-01'),
    dueDate: day('2026-11-03'),
    totals: [{ rate: 0, net: '850', tax: '0' }],
    currency: EUR,
    accountId: 'f6000000-0000-4000-8000-0000000000a4',
    receiptId: null,
    recordedAt: new Date('2026-11-01T10:00:00.000Z'),
    postedEntryId: null,
    correctsExpenseId: null,
    correctedByExpenseId: null
};

/**
 * An expense in US dollars, recorded at the rate of its day: 100 US dollars, which were 86.21 euro.
 */
export const SOFTWARE_EXPENSE: ExpenseModel = {
    ...RENT_EXPENSE,
    id: IDS.softwareExpense,
    supplier: { name: 'Example Cloud Inc.', address: null, vatId: null },
    documentNumber: 'EC-2026-31',
    documentDate: day('2026-11-12'),
    dueDate: null,
    totals: [{ rate: 0, net: '80', tax: '0' }, { rate: 0, net: '20', tax: '0' }],
    currency: 'USD',
    exchange: { rate: '1.16', ratedOn: day('2026-11-12'), vatRates: [], isVatOpen: false },
    recordedAt: new Date('2026-11-12T10:00:00.000Z')
};

/**
 * A payment of that expense by card, of which the bank says what was paid in US dollars.
 */
export const CARD_PAYMENT: BankTransactionModel = {
    ...createTransaction(IDS.cardPayment, '2026-11-14', '-87.5', 'EXAMPLE CLOUD', 'Card payment'),
    instructedAmount: '100',
    instructedCurrency: 'USD'
};

/**
 * The match of that payment with its expense.
 */
export const CARD_MATCH: BankMatchModel = {
    ...createMatch(IDS.cardMatch, IDS.cardPayment, [BankMatchTargetType.EXPENSE, IDS.softwareExpense], '87.5', '2026-11-15T09:00:00.000Z'),
    targetAmount: '100'
};

/**
 * Creates an account of the books.
 * @param id - Its id.
 * @param number - Its number.
 * @param name - What it is called.
 * @param type - What it holds.
 * @returns The account, open.
 */
function createBookkeepingAccount(id: string, number: string, name: string, type: BookkeepingAccountType): BookkeepingAccountModel {
    return { id, tenantId: TENANT_ID, number, name, type, statementPosition: null, creditStatementPosition: null, closedAt: null };
}

/**
 * The accounts of the books, by number: the subscribed capital, the money in transit, a closed account, the bank fees, and
 * what was received for assets sold.
 */
export const BOOKKEEPING_ACCOUNTS: BookkeepingAccountModel[] = [
    createBookkeepingAccount(IDS.capitalAccount, '0800', 'Subscribed capital', BookkeepingAccountType.EQUITY),
    createBookkeepingAccount(IDS.transitAccount, '1360', 'Money in transit', BookkeepingAccountType.ASSET),
    {
        ...createBookkeepingAccount(IDS.closedAccount, '1590', 'Clearing account', BookkeepingAccountType.ASSET),
        closedAt: day('2025-12-31')
    },
    createBookkeepingAccount(IDS.feesAccount, '4970', 'Bank fees', BookkeepingAccountType.EXPENSE),
    createBookkeepingAccount(IDS.assetSalesAccount, '8820', 'Assets sold', BookkeepingAccountType.REVENUE)
];

/**
 * What the api asks about the VAT of a payment matched with the account of the bank fees.
 */
export const VAT_PAYMENT_QUESTION: VatPaymentQuestionModel = {
    question: 'Does this payment hold VAT?',
    kinds: [
        {
            name: UstgPaymentKind.NONE,
            displayName: 'No VAT applies',
            description: 'Such as the charges of a bank in Germany, an insurance, a rent without VAT, a contribution, a fee of an authority, or something bought from a small business.',
            needsExpense: false,
            needsInvoice: false,
            vatCase: VatCase.NO_EFFECT
        },
        {
            name: UstgPaymentKind.VAT_STATED,
            displayName: 'Its invoice states VAT',
            description: 'Also one that should state VAT and doesn\'t, and one of customs or a carrier for import VAT. Record it as an expense, which deducts the VAT, and match the payment with that.',
            needsExpense: true,
            needsInvoice: false,
            vatCase: null
        },
        {
            name: UstgPaymentKind.VAT_OWED,
            displayName: 'You owe the VAT, or the supplier is based abroad',
            description: 'The invoice says that the customer owes the VAT, or a company abroad was paid, such as for software, advertising or a bank account. Record it as an expense, which says whether you owe VAT on it, and match the payment with that.',
            needsExpense: true,
            needsInvoice: false,
            vatCase: null
        }
    ],
    proposedKind: null,
    isRequired: true
};

/**
 * What the api asks about the VAT of a payment matched with the account of the assets sold, also about money received.
 */
export const VAT_SALES_QUESTION: VatPaymentQuestionModel = {
    question: 'Is this payment for something you sold?',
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
    proposedKind: null,
    isRequired: true
};

/**
 * The match approving the suggestion of the invoice records.
 */
export const INVOICE_MATCH: BankMatchModel = createMatch(
    'd4000000-0000-4000-8000-000000000005',
    IDS.invoicePayment,
    [BankMatchTargetType.INVOICE, IDS.invoice7],
    '1190',
    '2026-11-30T09:00:00.000Z'
);

/**
 * The suggestion of the invoice once it was approved, with the match it recorded.
 */
export const APPROVED_INVOICE_SUGGESTION: ApprovalRequestDetailsModel = {
    request: { ...INVOICE_SUGGESTION, status: ApprovalRequestStatus.APPROVED },
    decision: {
        id: 'a7000000-0000-4000-8000-000000000001',
        tenantId: TENANT_ID,
        chainSequence: 1,
        chainHash: 'hash',
        requestId: IDS.invoiceSuggestion,
        decision: ApprovalDecisionType.APPROVED,
        decidedBy: USER_ID,
        decidedByKind: ApprovalActorKind.USER,
        decidedAt: new Date('2026-11-30T09:00:00.000Z'),
        note: null,
        result: INVOICE_MATCH,
        error: null
    }
};

/**
 * What importing the file of November stored: its statement, and the one of October skipped as imported before.
 */
export const IMPORT_RESULT: BankStatementImportModel = {
    statements: [NOVEMBER],
    skippedStatementCount: 1,
    transactionCount: 6,
    skippedTransactionCount: 0
};

/**
 * Gets what the api sends: json, whose dates are strings.
 * @param value - The model.
 * @returns The model as json would hand it over.
 */
export function toJson(value: unknown): object {
    return JSON.parse(JSON.stringify(value)) as object;
}
/**
 * A CAMT.053 file with a statement of each account, cut down to what names the account, with an entry whose
 * counterparty has an IBAN too, which names no account of the file.
 * @param ibans - The IBAN of the account of each statement, in any spacing.
 * @returns The content of the file.
 */
export function createCamt(...ibans: string[]): string {
    const statements: string[] = ibans.map(iban => '<Stmt><Id>S-2026-011</Id>'
        + `<Acct><Id><IBAN>${iban}</IBAN></Id></Acct>`
        + '<Ntry><NtryDtls><TxDtls><RltdPties>'
        + `<DbtrAcct><Id><IBAN>${EXAMPLE_LTD_IBAN}</IBAN></Id></DbtrAcct>`
        + '</RltdPties></TxDtls></NtryDtls></Ntry>'
        + '</Stmt>');
    return '<?xml version="1.0" encoding="UTF-8"?>'
        + '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08">'
        + `<BkToCstmrStmt>${statements.join('')}</BkToCstmrStmt></Document>`;
}