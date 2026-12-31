/* eslint-disable unicorn/no-null -- the api answers null for NIL and for every value a record doesn't have, which the fixtures mirror */
import { BookkeepingAccountModel, BookkeepingAccountType, BookkeepingTrialBalanceModel, EBilanzAccountingStandard, EBilanzAccountModel, EBilanzContentModel, EBilanzRevisionStatus, EBilanzExporterModel, EBilanzFindingCode, EBilanzFindingModel, EBilanzFixedAssetModel, EBilanzPositionModel, GermanBookkeepingCompanyModel } from 'zibri-contract';

import { ACCOUNT_IDS, ACCOUNTS, FISCAL_YEAR_IDS, SETTINGS } from './bookkeeping.fixtures';

// The E-Bilanz of the closed fiscal year 2025 of the books of the fixtures, as the E-Bilanz routes of zibri answer it:
// office equipment bought for 2,000 and depreciated by 200, the bank, money in transit of 250, the share capital and
// the result of 950, which revenue of 3,000, the rent of the old office and the depreciation make. Money in transit has
// no position of its own until it is mapped, so the balance sheet doesn't balance, and the statement of changes in
// fixed assets needs the depreciation of the year, which the books don't hold as a figure of it. The positions, columns
// and labels are those of the HGB taxonomy 6.9, shortened to what these books state.

/**
 * The url the specs and stories have the E-Bilanz at.
 */
export const E_BILANZ_BASE_URL: string = '/api/e-bilanz';

/**
 * The element name of the position of the office equipment, the one row of the fixed assets with accounts.
 */
export const OFFICE_EQUIPMENT_POSITION: string = 'bs.ass.fixAss.tan.otherEquipm.office';

/**
 * The column of the depreciation of the year, the figure the statement of changes in fixed assets needs.
 */
export const DEPRECIATION_COLUMN: string = 'accDepr.DeprPeriod.regular';

/**
 * The position money in transit is mapped to.
 */
export const TRANSIT_POSITION: string = 'bs.ass.currAss.cashEquiv.misc';

/**
 * The exporter of the XBRL instance document.
 */
export const XBRL_EXPORTER: EBilanzExporterModel = { name: 'xbrl', mimeType: 'application/xml', fileExtension: 'xbrl' };

/**
 * The company of the books as the German company model holds it.
 */
export const GERMAN_COMPANY: GermanBookkeepingCompanyModel = {
    name: SETTINGS.company?.name ?? '',
    seat: 'Berlin',
    registerCourt: 'Amtsgericht Charlottenburg',
    registerNumber: 'HRB 123456 B',
    taxNumber: '1121081508150',
    taxOfficeNumber: '1121',
    address: { street: 'Hauptstraße', houseNumber: '1', postalCode: '10115', city: 'Berlin', country: 'DE' },
    business: 'Software development',
    taxAdvisor: false
};

/**
 * The deadline of the E-Bilanz 2025 of a company without a tax advisor, 31 July 2026, § 149 (2) AO.
 */
export const DEADLINE_2025: string = '2026-07-31T00:00:00.000Z';

// the element names of the positions the books state, which the positions below them name as their parent.
const ASSETS: string = 'bs.ass';
const FIXED_ASSETS: string = 'bs.ass.fixAss';
const TANGIBLE_ASSETS: string = 'bs.ass.fixAss.tan';
const OTHER_EQUIPMENT: string = 'bs.ass.fixAss.tan.otherEquipm';
const CURRENT_ASSETS: string = 'bs.ass.currAss';
const CASH: string = 'bs.ass.currAss.cashEquiv';
const EQUITY_AND_LIABILITIES: string = 'bs.eqLiab';
const EQUITY: string = 'bs.eqLiab.equity';
const NET_INCOME: string = 'is.netIncome';
const OPERATING: string = 'is.netIncome.regular.operatingTC';

const OTHER_EQUIPMENT_LABEL: string = 'andere Anlagen, Betriebs- und Geschäftsausstattung';

const OFFICE_EQUIPMENT: BookkeepingAccountModel = {
    id: 'b6181a2b-1c5f-47da-88b9-04d637c92540',
    tenantId: SETTINGS.tenantId,
    number: '0420',
    name: 'Office equipment',
    type: BookkeepingAccountType.ASSET,
    statementPosition: 'assets.A.II.3',
    creditStatementPosition: null,
    closedAt: null
};
const DEPRECIATION: BookkeepingAccountModel = {
    id: 'c7292b3c-2d60-48eb-99ca-15e748da3651',
    tenantId: SETTINGS.tenantId,
    number: '4830',
    name: 'Depreciation',
    type: BookkeepingAccountType.EXPENSE,
    statementPosition: 'income-statement.7.a',
    creditStatementPosition: null,
    closedAt: null
};

/**
 * Finds an account of the fixtures.
 * @param id - Its id.
 * @returns The account.
 * @throws {Error} When the fixtures have no account of the id.
 */
function getAccount(id: string): BookkeepingAccountModel {
    const account: BookkeepingAccountModel | undefined = [...ACCOUNTS, OFFICE_EQUIPMENT, DEPRECIATION]
        .find(candidate => candidate.id === id);
    if (account == undefined) {
        throw new Error(`The fixtures have no account ${id}.`);
    }
    return account;
}

/**
 * The trial balance of 2025 without its closing entry, whose balances the E-Bilanz states.
 */
export const TRIAL_BALANCE_2025: BookkeepingTrialBalanceModel = {
    fiscalYearId: FISCAL_YEAR_IDS.year2025,
    start: new Date('2025-01-01T00:00:00.000Z'),
    until: new Date('2025-12-31T00:00:00.000Z'),
    rows: [
        { account: OFFICE_EQUIPMENT, debit: '2000', credit: '200', balance: '1800' },
        { account: getAccount(ACCOUNT_IDS.bank), debit: '15500', credit: '4100', balance: '11400' },
        { account: getAccount(ACCOUNT_IDS.transit), debit: '250', credit: '0', balance: '250' },
        { account: getAccount(ACCOUNT_IDS.capital), debit: '0', credit: '12500', balance: '-12500' },
        { account: getAccount(ACCOUNT_IDS.oldRent), debit: '1850', credit: '0', balance: '1850' },
        { account: DEPRECIATION, debit: '200', credit: '0', balance: '200' },
        { account: getAccount(ACCOUNT_IDS.revenue), debit: '0', credit: '3000', balance: '-3000' }
    ],
    debit: '19800',
    credit: '19800',
    debitBalances: '15500',
    creditBalances: '15500'
};

/**
 * Creates an account of a position, as its account level detail states it.
 * @param account - The account.
 * @param balance - Its balance, positive on the side the position counts.
 * @returns The account of the position.
 */
function createAccount(account: BookkeepingAccountModel, balance: string): EBilanzAccountModel {
    return { accountId: account.id, number: account.number, name: account.name, balance };
}

/**
 * Creates a position.
 * @param name - Its element name.
 * @param parent - The position it is below, or null at the top.
 * @param label - Its German label.
 * @param amount - Its amount, or null for NIL.
 * @param accounts - The accounts it is made of.
 * @returns The position.
 */
function createPosition(
    name: string,
    parent: string | null,
    label: string,
    amount: string | null,
    accounts: EBilanzAccountModel[] = []
): EBilanzPositionModel {
    const statement: string = name.startsWith('bs.') ? 'balanceSheet' : 'incomeStatement';
    return { name, statement, parent, label, requirement: amount == undefined ? 'M' : 'S', amount, accounts };
}

/**
 * Creates a row of the statement of changes in fixed assets, with the columns of the fixtures.
 * @param position - The element name of its position.
 * @param parent - The row it is summed into, or null for the fixed assets.
 * @param label - The German label of its position.
 * @param depreciation - The depreciation of the year, or null while no figure names it.
 * @param difference - What the tax balance sheet depreciates more as planned, which the Überleitungsrechnung of a
 * commercial balance sheet changes in each column, or undefined for none.
 * @returns The row.
 */
function createFixedAsset(
    position: string,
    parent: string | null,
    label: string,
    depreciation: string | null,
    difference: string | undefined
): EBilanzFixedAssetModel {
    const accumulated: string = depreciation ?? '0';
    return {
        position,
        label,
        parent,
        ...difference == undefined
            ? {}
            : {
                differences: [
                    { column: 'grossCost.beginning', label: 'Anschaffungs- und Herstellungskosten zum Anfang der Periode', amount: '0' },
                    { column: 'gross.addition', label: 'Anschaffungs- und Herstellungskosten, Zugänge', amount: '0' },
                    { column: 'gross.release', label: 'Anschaffungs- und Herstellungskosten, Abgänge', amount: '0' },
                    { column: 'gross', label: 'Anschaffungs- und Herstellungskosten zum Ende der Periode', amount: '0' },
                    { column: 'accDepr.beginning', label: 'Kumulierte Abschreibungen zum Anfang der Periode', amount: '0' },
                    {
                        column: DEPRECIATION_COLUMN,
                        label: 'Abschreibungen, Sonderabschreibungen und sonstige Abzüge der Periode, planmäßige Abschreibung',
                        amount: difference
                    },
                    { column: 'accDepr', label: 'Kumulierte Abschreibungen zum Ende der Periode', amount: difference },
                    { column: 'revaluation', label: 'Zuschreibungen', amount: '0' },
                    { column: 'all', label: 'Buchwert zum Ende der Periode', amount: String(-Number(difference)) }
                ]
            },
        values: [
            { column: 'grossCost.beginning', label: 'Anschaffungs- und Herstellungskosten zum Anfang der Periode', amount: '0' },
            { column: 'gross.addition', label: 'Anschaffungs- und Herstellungskosten, Zugänge', amount: '2000' },
            { column: 'gross.release', label: 'Anschaffungs- und Herstellungskosten, Abgänge', amount: null },
            { column: 'gross', label: 'Anschaffungs- und Herstellungskosten zum Ende der Periode', amount: '2000' },
            { column: 'accDepr.beginning', label: 'Kumulierte Abschreibungen zum Anfang der Periode', amount: '0' },
            {
                column: DEPRECIATION_COLUMN,
                label: 'Abschreibungen, Sonderabschreibungen und sonstige Abzüge der Periode, planmäßige Abschreibung',
                amount: depreciation
            },
            { column: 'accDepr', label: 'Kumulierte Abschreibungen zum Ende der Periode', amount: accumulated },
            { column: 'revaluation', label: 'Zuschreibungen', amount: null },
            { column: 'all', label: 'Buchwert zum Ende der Periode', amount: String(2000 - Number(accumulated)) }
        ]
    };
}

/**
 * Resolves the E-Bilanz 2025 as the books state it.
 * @param accountingStandard - Which balance sheet it states, the commercial one with a tax balance sheet depreciating
 * the office equipment by 100 more.
 * @param transitMapped - Whether money in transit is mapped to a position of its own.
 * @param depreciation - The depreciation of the year the figures name, or undefined for none.
 * @param revisionStatus - How it corrects the E-Bilanz filed before, `original` for the first, which the GCD module
 * states.
 * @returns The content.
 */
export function resolveEBilanzContent(
    accountingStandard: EBilanzAccountingStandard,
    transitMapped: boolean,
    depreciation: string | undefined,
    revisionStatus: EBilanzRevisionStatus = EBilanzRevisionStatus.ORIGINAL
): EBilanzContentModel {
    const transit: EBilanzAccountModel = createAccount(getAccount(ACCOUNT_IDS.transit), '250');
    const cash: string = transitMapped ? '11650' : '11400';
    const assets: string = transitMapped ? '13450' : '13200';
    // the tax balance sheet of a commercial one depreciates the office equipment by 100 more
    const difference: string | undefined = accountingStandard === EBilanzAccountingStandard.COMMERCIAL ? '100' : undefined;
    return {
        fiscalYearId: FISCAL_YEAR_IDS.year2025,
        start: '2025-01-01T00:00:00.000Z',
        end: '2025-12-31T00:00:00.000Z',
        taxonomyVersion: '6.9',
        accountingStandard,
        incomeStatementForm: 'total-cost',
        company: GERMAN_COMPANY,
        positions: [
            createPosition(ASSETS, null, 'Bilanzsumme, Summe Aktiva', assets),
            createPosition(FIXED_ASSETS, ASSETS, 'Anlagevermögen', '1800'),
            createPosition(`${FIXED_ASSETS}.intan`, FIXED_ASSETS, 'Immaterielle Vermögensgegenstände', null),
            createPosition(TANGIBLE_ASSETS, FIXED_ASSETS, 'Sachanlagen', '1800'),
            createPosition(OTHER_EQUIPMENT, TANGIBLE_ASSETS, OTHER_EQUIPMENT_LABEL, '1800'),
            createPosition(
                OFFICE_EQUIPMENT_POSITION,
                OTHER_EQUIPMENT,
                'Büroeinrichtung',
                '1800',
                [createAccount(OFFICE_EQUIPMENT, '1800')]
            ),
            createPosition(CURRENT_ASSETS, ASSETS, 'Umlaufvermögen', cash),
            createPosition(`${CURRENT_ASSETS}.receiv`, CURRENT_ASSETS, 'Forderungen und sonstige Vermögensgegenstände', null),
            createPosition(CASH, CURRENT_ASSETS, 'Kassenbestand, Bundesbankguthaben, Guthaben bei Kreditinstituten und Schecks', cash),
            createPosition(
                `${CASH}.bank`,
                CASH,
                'Guthaben bei Kreditinstituten',
                '11400',
                [createAccount(getAccount(ACCOUNT_IDS.bank), '11400')]
            ),
            ...transitMapped
                ? [createPosition(TRANSIT_POSITION, CASH, 'übrige / nicht zuordenbare Zahlungsmittel', '250', [transit])]
                : [],
            createPosition(EQUITY_AND_LIABILITIES, null, 'Bilanzsumme, Summe Passiva', '13450'),
            createPosition(EQUITY, EQUITY_AND_LIABILITIES, 'Eigenkapital', '13450'),
            createPosition(
                `${EQUITY}.subscribed`,
                EQUITY,
                'Gezeichnetes Kapital',
                '12500',
                [createAccount(getAccount(ACCOUNT_IDS.capital), '12500')]
            ),
            createPosition(
                `${EQUITY}.netIncome`,
                EQUITY,
                'Jahresüberschuss/-fehlbetrag',
                '950',
                [createAccount(getAccount(ACCOUNT_IDS.carriedForward), '950')]
            ),
            createPosition(`${EQUITY_AND_LIABILITIES}.liab`, EQUITY_AND_LIABILITIES, 'Verbindlichkeiten', null),
            createPosition(NET_INCOME, null, 'Jahresüberschuss/Jahresfehlbetrag', '950'),
            createPosition(
                `${OPERATING}.grossTradingProfit.totalOutput.netSales`,
                NET_INCOME,
                'Umsatzerlöse',
                '3000',
                [createAccount(getAccount(ACCOUNT_IDS.revenue), '3000')]
            ),
            createPosition(
                `${OPERATING}.deprAmort.fixAss.tan`,
                NET_INCOME,
                'Abschreibungen auf Sachanlagen',
                '200',
                [createAccount(DEPRECIATION, '200')]
            ),
            createPosition(
                `${OPERATING}.otherCost.fixingLandBuildings`,
                NET_INCOME,
                'Raumkosten',
                '1850',
                [createAccount(getAccount(ACCOUNT_IDS.oldRent), '1850')]
            )
        ],
        fixedAssets: [
            createFixedAsset(FIXED_ASSETS, null, 'Anlagevermögen', depreciation ?? null, difference),
            createFixedAsset(TANGIBLE_ASSETS, FIXED_ASSETS, 'Sachanlagen', depreciation ?? null, difference),
            createFixedAsset(OTHER_EQUIPMENT, TANGIBLE_ASSETS, OTHER_EQUIPMENT_LABEL, depreciation ?? null, difference),
            createFixedAsset(OFFICE_EQUIPMENT_POSITION, OTHER_EQUIPMENT, 'Büroeinrichtung', depreciation ?? null, difference)
        ],
        fields: [
            { name: 'genInfo.company.id.name', label: 'Firmenname', value: GERMAN_COMPANY.name, occurrence: 0 },
            { name: 'genInfo.company.id.idNo.type.companyId.ST13', label: 'Steuernummer', value: GERMAN_COMPANY.taxNumber, occurrence: 0 },
            { name: 'genInfo.report.id.revisionStatus', label: 'Status der Berichtigung', value: revisionStatus, occurrence: 0 }
        ]
    };
}

/**
 * The finding of the api about a balance sheet that states nothing, as it answers it for books without balances.
 */
export const BALANCE_SHEET_EMPTY_FINDING: EBilanzFindingModel = {
    position: ASSETS,
    message: 'The balance sheet states nothing, as no account has a balance at the end of the fiscal year. The books need to hold its '
        + 'balances, at least the opening balances it starts with.',
    code: EBilanzFindingCode.BALANCE_SHEET_EMPTY
};

/**
 * The finding of the api about a column of the office equipment the Überleitungsrechnung changes to below 0.
 */
export const FIXED_ASSET_TAX_VALUE_FINDING: EBilanzFindingModel = {
    position: OFFICE_EQUIPMENT_POSITION,
    message: 'The Überleitungsrechnung changes "Abschreibungen der Periode, planmäßige Abschreibung" of "Büroeinrichtung" in the '
        + 'statement of changes in fixed assets to -€100.00, which cannot be below 0: state the change in the column the books '
        + 'state it in.',
    code: EBilanzFindingCode.FIXED_ASSET_TAX_VALUE
};

/**
 * Resolves what the E-Bilanz 2025 needs, in the words of the api.
 * @param transitMapped - Whether money in transit is mapped to a position of its own.
 * @param depreciation - The depreciation of the year the figures name, 0 for none.
 * @returns The findings.
 */
export function resolveEBilanzFindings(transitMapped: boolean, depreciation: string = '0'): EBilanzFindingModel[] {
    const bookValue: string = String(2000 - Number(depreciation));
    return [
        ...transitMapped
            ? []
            : [
                {
                    position: '1360',
                    message: 'The account 1360 Money in transit has a balance and needs a position of the taxonomy 6.9 of the E-Bilanz: '
                        + 'a mapping of its own, or a statement position the taxonomy maps.'
                },
                { position: ASSETS, message: 'The balance sheet needs to balance: bs.ass states 13200 and bs.eqLiab states 13450.' }
            ],
        ...bookValue === '1800'
            ? []
            : [
                {
                    position: OFFICE_EQUIPMENT_POSITION,
                    message: `The statement of changes in fixed assets of ${OFFICE_EQUIPMENT_POSITION} states the book value `
                        + `${bookValue} at the end of the year, all, and needs to equal the balance sheet, 1800: name the figures the `
                        + 'books do not hold, such as the depreciation of the year.'
                },
                {
                    position: FIXED_ASSETS,
                    message: `The statement of changes in fixed assets of bs.ass.fixAss states the book value ${bookValue} at the end `
                        + 'of the year, all, and needs to equal the balance sheet, 1800: name the figures the books do not hold of the '
                        + 'positions below it.'
                }
            ]
    ];
}