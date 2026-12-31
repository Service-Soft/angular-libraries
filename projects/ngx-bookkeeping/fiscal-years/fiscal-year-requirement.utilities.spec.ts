import { describe, expect, test } from 'vitest';
import { BookkeepingFiscalYearRequirementModel } from 'zibri-contract';

import { FISCAL_YEAR_PROPOSAL_2027, POSTING_RULES } from '../fixtures/bookkeeping.fixtures';
import { FiscalYearRequirementUtilities } from './fiscal-year-requirement.utilities';

const AVERAGE_EMPLOYEES: string = 'conformanceValues.hgb-corporation.averageEmployees';
const BEFORE: string = 'conformanceValues.hgb-corporation.before';
const LEGAL_RESERVE: string = 'postingRules.conformanceAccounts.ug-legal-reserve.legalReserveAccountId';

/* eslint-disable typescript/no-deprecated -- zibri-contract 3.x requires the deprecated `fields` beside `paths` */
// a requirement met by either of its paths, of the values of the fiscal year or of an account of its posting rules.
const EITHER: BookkeepingFiscalYearRequirementModel = { paths: [BEFORE, LEGAL_RESERVE], fields: [] };

// `fields` as zibri 3.5 answers them beside `paths`, which the utilities don't read.
const REQUIREMENTS: BookkeepingFiscalYearRequirementModel[] = [
    { paths: [AVERAGE_EMPLOYEES], fields: ['averageEmployees'] },
    EITHER,
    { paths: ['postingRules.revenueAccounts'], fields: ['postingRules.revenueAccounts'] },
    { paths: ['balanceSheetNote', 'postingRules.payablesAccountId'], fields: ['balanceSheetNote', 'postingRules.payablesAccountId'] }
];
/* eslint-enable typescript/no-deprecated */

describe('FiscalYearRequirementUtilities', () => {
    test('requires a path a requirement names on its own, not one of several', () => {
        expect(FiscalYearRequirementUtilities.resolveRequired(REQUIREMENTS, AVERAGE_EMPLOYEES)).toBe(true);
        expect(FiscalYearRequirementUtilities.resolveRequired(REQUIREMENTS, BEFORE)).toBe(false);
        expect(FiscalYearRequirementUtilities.resolveRuleRequired(REQUIREMENTS, 'revenueAccounts')).toBe(true);
        expect(FiscalYearRequirementUtilities.resolveRuleRequired(REQUIREMENTS, 'payablesAccountId')).toBe(false);
    });

    test('finds the requirements none of whose paths has a value, an empty list, a blank text and a missing key being none', () => {
        const unmet: BookkeepingFiscalYearRequirementModel[] = FiscalYearRequirementUtilities.findUnmet(REQUIREMENTS, {
            // eslint-disable-next-line unicorn/no-null -- the api takes null for a value the fiscal year doesn't have
            conformanceValues: { 'hgb-corporation': { averageEmployees: 0, before: null } },
            balanceSheetNote: ' ',
            postingRules: { ...POSTING_RULES, revenueAccounts: [], conformanceAccounts: {} }
        });

        expect(unmet).toEqual([REQUIREMENTS[1], REQUIREMENTS[2], REQUIREMENTS[3]]);
    });

    test('meets a requirement by any of its paths, also one of the accounts of a conformance', () => {
        const unmet: BookkeepingFiscalYearRequirementModel[] = FiscalYearRequirementUtilities.findUnmet(
            [EITHER],
            { postingRules: POSTING_RULES }
        );

        expect(unmet).toEqual([]);
    });

    test('leaves out paths of the requirements and of a fiscal year to add, and a requirement left without any', () => {
        const { conformanceValues, postingRules } = FISCAL_YEAR_PROPOSAL_2027;

        expect(FiscalYearRequirementUtilities.resolveRequirementsWithout(REQUIREMENTS, [AVERAGE_EMPLOYEES, BEFORE]))
            .toEqual([{ ...EITHER, paths: [LEGAL_RESERVE] }, ...REQUIREMENTS.slice(2)]);
        expect(FiscalYearRequirementUtilities.resolveFiscalYearWithout({ conformanceValues, postingRules }, [AVERAGE_EMPLOYEES, 'conformanceValues.kstg.missing']))
            .toEqual({ conformanceValues: { 'hgb-corporation': {} }, postingRules });
        // a copy, the fiscal year given keeps its values
        expect(conformanceValues).toEqual({ 'hgb-corporation': { averageEmployees: 2 } });
    });

    test('meets every requirement of the proposal with its values', () => {
        const { requirements, conformanceValues, postingRules } = FISCAL_YEAR_PROPOSAL_2027;

        expect(FiscalYearRequirementUtilities.findUnmet(requirements, { conformanceValues, postingRules })).toEqual([]);
    });
});