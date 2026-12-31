import { StringOption } from '@service-soft/ngx-entity/entity';
import { describe, expect, test } from 'vitest';
import { ExpenseModel } from 'zibri-contract';

import { type VatReasonFormats } from './vat-reason-formats.model';
import { HOSTING_EXPENSE, LICENSE_EXPENSE, VAT_EU_QUESTION } from '../fixtures/bookkeeping.fixtures';
import { VatReason } from './vat-reason.model';
import { VatReasonUtilities } from './vat-reason.utilities';

describe('VatReasonUtilities', () => {
    test.each([
        ['the one it states', { countryId: 'LU', vatId: 'DE123456789' }, 'LU'],
        ['the one of its VAT ID', { vatId: ' ie1234567T ' }, 'IE'],
        ['Greece by its own prefix', { vatId: 'EL123456789' }, 'GR'],
        ['Northern Ireland by its own prefix', { vatId: 'XI123456789' }, 'GB'],
        ['none for the One-Stop-Shop', { vatId: 'EU372000041' }, undefined],
        ['none for a prefix that is no country', { vatId: 'ZZ123456789' }, undefined],
        ['none for a VAT ID without a prefix', { vatId: '12/345/67890' }, undefined],
        ['none without a VAT ID', { name: 'Sample' }, undefined],
        ['none without a supplier', undefined, undefined]
    ])('finds the country of a supplier: %s', (_, supplier, countryId) => {
        expect(VatReasonUtilities.findCountryId(supplier)).toBe(countryId);
    });

    test('takes two reasons as the same by what is saved of them', () => {
        const reason: object = { vatKind: 'EU_SERVICE', owedRate: 19 };
        expect(VatReasonUtilities.isSame(reason, { ...reason, countryId: 'IE', questions: [{ rate: 0, isAsked: true, kinds: VAT_EU_QUESTION.kinds }] })).toBe(true);
        expect(VatReasonUtilities.isSame(undefined, { countryId: 'IE', questions: [] })).toBe(true);
        expect(VatReasonUtilities.isSame(reason, { ...reason, owedRate: 7 })).toBe(false);
        expect(VatReasonUtilities.isSame(reason, { ...reason, vatKind: 'NONE' })).toBe(false);
        expect(VatReasonUtilities.isSame(reason, { ...reason, countryId: 'IE', isCountryChosen: true })).toBe(false);
    });

    test('offers one option for each rate that may be owed, whose value names its choice', () => {
        const formats: VatReasonFormats = { formatOwed: (kind, rate) => `${kind}, ${rate}`, formatOtherRate: (rate, usual) => `${rate}, not ${usual}.` };
        const options: StringOption[] = VatReasonUtilities.resolveOptions(VAT_EU_QUESTION.kinds, formats);
        expect(options.map(({ label }) => label)).toEqual([
            'A service, 19',
            'A service, 7',
            'Goods from another EU country, 19',
            'Goods from another EU country, 7',
            'Goods from another EU country, 0',
            'Work done in Germany, 19',
            'Work done in Germany, 7',
            'Land or a building in Germany, 19',
            'Import VAT',
            'Something without German VAT'
        ]);
        // the usual rate comes first, and any other says so
        const [{ description } = { description: undefined }] = VAT_EU_QUESTION.kinds;
        expect(options.slice(0, 2).map(option => option.description)).toEqual([description, `7, not 19. ${description}`]);
        expect(options[4]?.description).toMatch(/^0, not 19\. They came to Germany/);
        expect(options.map(({ value }) => VatReasonUtilities.findChoice(value))).toEqual([
            { vatKind: 'EU_SERVICE', owedRate: 19 },
            { vatKind: 'EU_SERVICE', owedRate: 7 },
            { vatKind: 'EU_GOODS', owedRate: 19 },
            { vatKind: 'EU_GOODS', owedRate: 7 },
            { vatKind: 'EU_GOODS', owedRate: 0 },
            { vatKind: 'REVERSE_CHARGE', owedRate: 19 },
            { vatKind: 'REVERSE_CHARGE', owedRate: 7 },
            { vatKind: 'REAL_ESTATE', owedRate: 19 },
            { vatKind: 'IMPORT_VAT' },
            { vatKind: 'NONE' }
        ]);
        expect(VatReasonUtilities.resolveOptions(undefined, formats)).toEqual([]);
        expect(VatReasonUtilities.findChoice(undefined)).toBeUndefined();
    });

    test.each([
        ['an answer with one of its rates', { vatKind: 'EU_SERVICE', owedRate: 7 }, true],
        ['a rate of 0', { vatKind: 'EU_GOODS', owedRate: 0 }, true],
        ['another rate', { vatKind: 'REAL_ESTATE', owedRate: 7 }, false],
        ['no rate where one is owed', { vatKind: 'EU_SERVICE' }, false],
        ['an answer without VAT', { vatKind: 'NONE' }, true],
        ['a rate where none is owed', { vatKind: 'NONE', owedRate: 19 }, false],
        ['an answer of another country', { vatKind: 'NOT_STATED' }, false],
        ['no answer', {}, false]
    ])('knows whether the answers offer %s', (_, choice, isOffered) => {
        expect(VatReasonUtilities.isOffered(choice, VAT_EU_QUESTION.kinds)).toBe(isOffered);
    });

    test('finds what is asked about a VAT rate', () => {
        const reason: VatReason = { questions: [{ rate: 19, isAsked: false, kinds: [] }, { rate: 0, isAsked: true, kinds: VAT_EU_QUESTION.kinds }] };
        expect(VatReasonUtilities.findQuestion(reason, 0)?.kinds).toBe(VAT_EU_QUESTION.kinds);
        expect(VatReasonUtilities.findQuestion(reason, 7)).toBeUndefined();
        expect(VatReasonUtilities.findQuestion(reason, undefined)).toBeUndefined();
        expect(VatReasonUtilities.findQuestion({}, 0)).toBeUndefined();
    });

    test('finds the answer of the latest expense of the same country', () => {
        const fromUk: ExpenseModel = {
            ...HOSTING_EXPENSE,
            supplier: { ...HOSTING_EXPENSE.supplier, countryId: 'GB' },
            documentNumber: 'EH-UK',
            totals: [{ rate: 0, net: '10', tax: '0', vatKind: 'REVERSE_CHARGE', owedRate: 19 }]
        };
        // eslint-disable-next-line unicorn/no-null -- the api answers null for a kind without VAT the company owes
        const exempt: ExpenseModel = { ...HOSTING_EXPENSE, documentNumber: 'EH-0', totals: [{ rate: 0, net: '10', tax: '0', vatKind: 'NONE', owedRate: null }] };

        expect(VatReasonUtilities.findLast([LICENSE_EXPENSE, fromUk, HOSTING_EXPENSE, exempt], 'IE', 0))
            .toEqual({ proposed: { vatKind: 'EU_SERVICE', owedRate: 19 }, proposedBy: 'EH-2026-03' });
        expect(VatReasonUtilities.findLast([exempt], 'IE', 0)).toEqual({ proposed: { vatKind: 'NONE' }, proposedBy: 'EH-0' });
        expect(VatReasonUtilities.findLast([LICENSE_EXPENSE, fromUk], 'IE', 0)).toBeUndefined();
    });

    test('finds the answer for amounts of the same VAT rate alone', () => {
        const both: ExpenseModel = {
            ...HOSTING_EXPENSE,
            totals: [{ rate: 0, net: '10', tax: '0', vatKind: 'EU_SERVICE', owedRate: 7 }, { rate: 19, net: '10', tax: '1.9', vatKind: 'SUPPLIER_VAT' }]
        };
        expect(VatReasonUtilities.findLast([HOSTING_EXPENSE, both], 'IE', 19)).toEqual({ proposed: { vatKind: 'SUPPLIER_VAT' }, proposedBy: 'EH-2026-03' });
        expect(VatReasonUtilities.findLast([both], 'IE', 0)?.proposed).toEqual({ vatKind: 'EU_SERVICE', owedRate: 7 });
        expect(VatReasonUtilities.findLast([both], 'IE', 7)).toBeUndefined();
    });
});