import { Injector } from '@angular/core';
import { EntityDefinitionsConfig, EntityProperty, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { DataListItem } from '@service-soft/ui/data-list';
import { describe, expect, test } from 'vitest';
import { BookkeepingConformanceFormModel,
    BookkeepingConformanceValuesModel,
    BookkeepingFiscalYearRequirementModel,
    KstgPensionPaymentAccountModel,
    ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD } from 'zibri-contract';

import { ACCOUNT_IDS, CONFORMANCE_FORMS, ENTRY_IDS, KSTG_CONFORMANCE_FORM, ENTRY_CONFORMANCE_FORM, PENSION_ACCOUNT_CONFORMANCE_FORM, PERFORMANCE_CONFORMANCE_FORM, POSTING_RULES, USTG_CONFORMANCE_FORM, WAIVER_CONFORMANCE_FORM } from '../fixtures/bookkeeping.fixtures';
import { ConformanceFormUtilities } from './conformance-form.utilities';
import { ConformanceValuesForm } from './conformance-values-form.model';

const AVERAGE_EMPLOYEES: string = 'conformanceValues.hgb-corporation.averageEmployees';
const LEGAL_RESERVE: string = 'postingRules.conformanceAccounts.ug-legal-reserve.legalReserveAccountId';

/* eslint-disable typescript/no-deprecated -- zibri-contract 3.x requires the deprecated `fields` beside `paths` */
// `fields` as zibri 3.5 answers them beside `paths`, which the utilities don't read.
const REQUIREMENTS: BookkeepingFiscalYearRequirementModel[] = [
    { paths: [AVERAGE_EMPLOYEES], fields: ['averageEmployees'] },
    { paths: [LEGAL_RESERVE], fields: ['postingRules.legalReserveAccountId'] }
];
/* eslint-enable typescript/no-deprecated */

// whether a property of the form of a conformance is required, as its input then is.
function isRequired(form: ConformanceValuesForm | undefined, key: string): boolean | undefined {
    const property: EntityProperty<object> | undefined = form == undefined ? undefined : EntityUtilities.findProperty(form.entity, key);
    return property == undefined ? undefined : EntityUtilities.resolveCondition(property.metadata.required, {}, Injector.create({ providers: [] }));
}

describe('ConformanceFormUtilities', () => {
    test('builds the forms of the conformances that ask for values, each value required that the api requires on its own', () => {
        const forms: ConformanceValuesForm[] = ConformanceFormUtilities.resolveValuesForms(
            CONFORMANCE_FORMS,
            REQUIREMENTS,
            { callbacks: [], relations: {}, components: {} }
        );

        expect(forms.map(form => form.conformance)).toEqual(['hgb-corporation']);
        expect(isRequired(forms[0], 'averageEmployees')).toBe(true);
        expect(isRequired(forms[0], 'before')).toBe(false);
    });

    test('leaves out a form that asks for nothing, like the provisions of books without any', () => {
        const forms: BookkeepingConformanceFormModel[] = [
            ...CONFORMANCE_FORMS,
            { conformance: 'hgb-provisions', fiscalYearValues: { name: 'HgbProvisionsFiscalYearValues', properties: [], validate: [] }, postingRuleAccounts: null }
        ];

        expect(ConformanceFormUtilities.resolveValuesForms(forms, REQUIREMENTS, { callbacks: [], relations: {}, components: {} }).map(form => form.conformance))
            .toEqual(['hgb-corporation']);
    });

    test('leaves out of a fiscal year that is added each value naming an entry, and a form left without values', () => {
        // the field itself isn't loaded by building the form
        const config: EntityDefinitionsConfig = {
            callbacks: [],
            relations: {},
            components: { [ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD]: async () => await Promise.reject(new Error('Not loaded.')) }
        };
        const forms: BookkeepingConformanceFormModel[] = [...CONFORMANCE_FORMS, ENTRY_CONFORMANCE_FORM];

        expect(ConformanceFormUtilities.resolveValuesForms(forms, REQUIREMENTS, config).map(form => form.conformance))
            .toEqual(['hgb-corporation', 'claim-waivers']);
        expect(ConformanceFormUtilities.resolveValuesForms(forms, REQUIREMENTS, config, true).map(form => form.conformance))
            .toEqual(['hgb-corporation']);
    });

    test('keeps a value naming an entry of any fiscal year for a fiscal year that is added', () => {
        const config: EntityDefinitionsConfig = {
            callbacks: [],
            relations: {},
            components: { [ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD]: async () => await Promise.reject(new Error('Not loaded.')) }
        };

        expect(ConformanceFormUtilities.resolveValuesForms([PERFORMANCE_CONFORMANCE_FORM], REQUIREMENTS, config, true).map(form => form.conformance))
            .toEqual(['hgb-accruals']);
        expect(ConformanceFormUtilities.resolveEntryPaths([PERFORMANCE_CONFORMANCE_FORM])).toEqual([]);
    });

    test('names the paths of the values naming an entry, and the entries the values name', () => {
        const forms: BookkeepingConformanceFormModel[] = [...CONFORMANCE_FORMS, ENTRY_CONFORMANCE_FORM];

        expect(ConformanceFormUtilities.resolveEntryPaths(forms)).toEqual(['conformanceValues.claim-waivers.waivedEntryId']);
        expect(ConformanceFormUtilities.resolveEntryIds(forms, { 'claim-waivers': { waivedEntryId: ENTRY_IDS.invoice }, 'hgb-corporation': { averageEmployees: 2 } }))
            .toEqual([ENTRY_IDS.invoice]);
        expect(ConformanceFormUtilities.resolveEntryIds(forms, { 'claim-waivers': { waivedEntryId: null } })).toEqual([]);
        expect(ConformanceFormUtilities.resolveEntryIds(forms, null)).toEqual([]);
        expect(ConformanceFormUtilities.resolveEntryPaths(CONFORMANCE_FORMS)).toEqual([]);
    });

    test('finds an entry a definition names inside, but not in the data of another component', () => {
        const entry: object = { type: 'custom', component: ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD };

        expect(ConformanceFormUtilities.resolveNamesOwnEntry(entry)).toBe(true);
        expect(ConformanceFormUtilities.resolveNamesOwnEntry({ ...entry, data: { everyFiscalYear: false } })).toBe(true);
        expect(ConformanceFormUtilities.resolveNamesOwnEntry({ ...entry, data: { everyFiscalYear: true } })).toBe(false);
        // like the rows of a list of waivers, each with its entry
        expect(ConformanceFormUtilities.resolveNamesOwnEntry({ type: 'array', items: { type: 'object', cls: { properties: [{ key: 'entryId', definition: entry }] } } }))
            .toBe(true);
        expect(ConformanceFormUtilities.resolveNamesOwnEntry({ type: 'custom', component: 'color', data: entry })).toBe(false);
        expect(ConformanceFormUtilities.resolveNamesOwnEntry(KSTG_CONFORMANCE_FORM.postingRuleAccounts)).toBe(false);
    });

    test('lists a value naming an entry by what the entry is called, and by its id while that isn\'t known', () => {
        const values: BookkeepingConformanceValuesModel = { 'claim-waivers': { waivedEntryId: ENTRY_IDS.invoice } };
        const label: string = 'Entry 4 · 03/10/2026 · Invoice RE-2026-0001 to Example Ltd.';

        expect(ConformanceFormUtilities.resolveValueItems([ENTRY_CONFORMANCE_FORM], values, new Map([[ENTRY_IDS.invoice, label]])))
            .toEqual([{ label: 'Entry of the waiver', value: label }]);
        expect(ConformanceFormUtilities.resolveValueItems([ENTRY_CONFORMANCE_FORM], values, new Map()))
            .toEqual([{ label: 'Entry of the waiver', value: ENTRY_IDS.invoice }]);
    });

    test('lists each value of each row of a list of objects, an entry inside by what it is called, and loads the entries for it', () => {
        const values: BookkeepingConformanceValuesModel = {
            kstg: { claimWaivers: [{ entryId: ENTRY_IDS.invoice, worth: 4000 }, { entryId: ENTRY_IDS.rent, worth: 0 }] }
        };
        const label: string = 'Entry 4 · 03/10/2026 · Invoice RE-2026-0001 to Example Ltd.';

        expect(ConformanceFormUtilities.resolveValueItems([WAIVER_CONFORMANCE_FORM], values, new Map([[ENTRY_IDS.invoice, label]]))).toEqual([
            { label: 'Claims the shareholders waived · 1 · Entry of the waiver', value: label },
            { label: 'Claims the shareholders waived · 1 · Worth of the claim', value: 4000 },
            { label: 'Claims the shareholders waived · 2 · Entry of the waiver', value: ENTRY_IDS.rent },
            { label: 'Claims the shareholders waived · 2 · Worth of the claim', value: 0 }
        ]);
        expect(ConformanceFormUtilities.resolveValueItems([WAIVER_CONFORMANCE_FORM], { kstg: { claimWaivers: [] } }, new Map())).toEqual([]);
        // each once, however often it is named
        const twice: BookkeepingConformanceValuesModel = {
            kstg: { claimWaivers: [{ entryId: ENTRY_IDS.invoice, worth: 1 }, { entryId: ENTRY_IDS.rent, worth: 1 }, { entryId: ENTRY_IDS.invoice, worth: 2 }] }
        };
        expect(ConformanceFormUtilities.resolveEntryIds([WAIVER_CONFORMANCE_FORM], twice)).toEqual([ENTRY_IDS.invoice, ENTRY_IDS.rent]);
        expect(ConformanceFormUtilities.resolveEntryPaths([WAIVER_CONFORMANCE_FORM])).toEqual(['conformanceValues.kstg.claimWaivers']);
    });

    test('names the accounts the conformances ask of the posting rules, required as the api requires them', () => {
        expect(ConformanceFormUtilities.resolveAccountFields(CONFORMANCE_FORMS, REQUIREMENTS)).toEqual([
            {
                conformance: 'ug-legal-reserve',
                key: 'legalReserveAccountId',
                label: 'Legal reserve',
                description: undefined,
                required: true,
                multiple: false,
                row: undefined
            },
            {
                conformance: 'ug-legal-reserve',
                key: 'reserveAllocationAccountId',
                label: 'Allocation to the legal reserve',
                description: undefined,
                required: false,
                multiple: false,
                row: undefined
            }
        ]);
    });

    test('names a list of accounts as one taking several, and lists them in one item', () => {
        const labels: ReadonlyMap<string, string> = new Map([[ACCOUNT_IDS.rent, '4210 Rent']]);

        expect(ConformanceFormUtilities.resolveAccountFields([KSTG_CONFORMANCE_FORM], [])).toEqual([
            { conformance: 'kstg', key: 'corporateTaxAccountId', label: 'Corporate income tax', description: undefined, required: false, multiple: false, row: undefined },
            {
                conformance: 'kstg',
                key: 'nonDeductibleAccountIds',
                label: 'Expenses not deductible',
                description: undefined,
                required: false,
                multiple: true,
                row: undefined
            }
        ]);
        expect(ConformanceFormUtilities.resolveAccountFields([USTG_CONFORMANCE_FORM], [])[1]?.description)
            .toBe('What is paid once a year for having one more month for each return (Dauerfristverlängerung)');
        expect(ConformanceFormUtilities.resolveAccountItems(
            [KSTG_CONFORMANCE_FORM],
            { kstg: { nonDeductibleAccountIds: [ACCOUNT_IDS.rent, ACCOUNT_IDS.reserve] } },
            labels
        )).toEqual([{ label: 'Expenses not deductible', value: `4210 Rent; ${ACCOUNT_IDS.reserve}` }]);
        expect(ConformanceFormUtilities.resolveAccountItems([KSTG_CONFORMANCE_FORM], { kstg: { nonDeductibleAccountIds: [] } }, labels))
            .toEqual([]);
    });

    test('names a list of rows naming an account each with the form of a row, and lists what each says of its account', () => {
        const labels: ReadonlyMap<string, string> = new Map([[ACCOUNT_IDS.rent, '4166 Pensions']]);
        const [field] = ConformanceFormUtilities.resolveAccountFields([PENSION_ACCOUNT_CONFORMANCE_FORM], []);

        expect([field?.multiple, field?.row?.name]).toEqual([true, 'KstgPensionPaymentAccount']);
        const rows: KstgPensionPaymentAccountModel[] = [
            { accountId: ACCOUNT_IDS.rent, commitmentKey: 'GF-1' },
            { accountId: ACCOUNT_IDS.reserve, commitmentKey: 'GF-2' }
        ];
        const items: DataListItem[] = [{ label: 'Pensions paid', value: `4166 Pensions: GF-1; ${ACCOUNT_IDS.reserve}: GF-2` }];

        expect(ConformanceFormUtilities.resolveAccountItems([PENSION_ACCOUNT_CONFORMANCE_FORM], { kstg: { shareholderPensionPaymentAccounts: rows } }, labels))
            .toEqual(items);
    });

    test('lists the values by the texts of their forms and options, by their keys without a form, and leaves out those not given', () => {
        const values: BookkeepingConformanceValuesModel = {
            'hgb-corporation': { averageEmployees: 2.5, before: 'SMALL' },
            // eslint-disable-next-line unicorn/no-null -- the api answers null for a value the fiscal year doesn't have
            'custom-law': { members: 3, chairs: null }
        };

        expect(ConformanceFormUtilities.resolveValueItems(CONFORMANCE_FORMS, values, new Map())).toEqual([
            { label: 'Average number of employees', value: 2.5 },
            { label: 'Before this fiscal year', value: 'Existed before as a small corporation' },
            { label: 'members', value: 3 }
        ]);
        expect(ConformanceFormUtilities.resolveValueItems([], values, new Map())).toEqual([
            { label: 'averageEmployees', value: 2.5 },
            { label: 'before', value: 'SMALL' },
            { label: 'members', value: 3 }
        ]);
    });

    test('lists the accounts by the texts of their forms and the labels of the accounts', () => {
        const labels: ReadonlyMap<string, string> = new Map([[ACCOUNT_IDS.reserve, '2930 Legal reserve']]);

        expect(ConformanceFormUtilities.resolveAccountItems(CONFORMANCE_FORMS, POSTING_RULES.conformanceAccounts, labels)).toEqual([
            { label: 'Legal reserve', value: '2930 Legal reserve' },
            { label: 'Allocation to the legal reserve', value: ACCOUNT_IDS.reserveAllocation }
        ]);
    });

    test('finds the text of a path of a value or an account, none for another path', () => {
        expect(ConformanceFormUtilities.findLabel(CONFORMANCE_FORMS, AVERAGE_EMPLOYEES)).toBe('Average number of employees');
        expect(ConformanceFormUtilities.findLabel(CONFORMANCE_FORMS, LEGAL_RESERVE)).toBe('Legal reserve');
        expect(ConformanceFormUtilities.findLabel(CONFORMANCE_FORMS, 'postingRules.receivablesAccountId')).toBeUndefined();
        expect(ConformanceFormUtilities.findLabel(CONFORMANCE_FORMS, 'conformanceValues.hgb-corporation.unknown')).toBeUndefined();
    });
});