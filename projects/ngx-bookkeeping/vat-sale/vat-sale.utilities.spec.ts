import { describe, expect, test } from 'vitest';
import { VatModel, VatSaleKindModel, VatSaleQuestionModel } from 'zibri-contract';

import { VatSaleUtilities } from './vat-sale.utilities';

const REASON: string = 'Steuerfrei als Kleinunternehmer gemäß § 19 UStG.';

function kindOf(name: string, ...vats: VatModel[]): VatSaleKindModel {
    return { name, displayName: name, description: name, vats: vats.map(vat => ({ ...vat, kind: name })) };
}

const HERE: VatSaleKindModel = kindOf('TAXED_HERE', { rate: 19, categoryCode: 'S' }, { rate: 7, categoryCode: 'S' });
const HERE_WITHOUT_VAT: VatSaleKindModel = kindOf('TAXED_HERE', { rate: 0, categoryCode: 'E', exemptionReason: REASON });
const SERVICE: VatSaleKindModel = kindOf('SERVICE_TO_EU', { rate: 0, categoryCode: 'AE', exemptionReason: 'Reverse charge' });
const RENT: VatSaleKindModel = kindOf('EXEMPT_RENT', { rate: 0, categoryCode: 'E', exemptionReason: '§ 4 Nr. 12 UStG' });
const CARE: VatSaleKindModel = kindOf('EXEMPT_SERVICE', { rate: 0, categoryCode: 'E', exemptionReason: '§ 4 UStG' });

const AT_HOME: VatSaleQuestionModel = { question: 'What?', kinds: [HERE, RENT, CARE], proposedKind: 'TAXED_HERE', isRequired: false };
const ABROAD: VatSaleQuestionModel = { question: 'What?', kinds: [SERVICE, HERE], proposedKind: 'SERVICE_TO_EU', isRequired: true };
const PRIVATE_ABROAD: VatSaleQuestionModel = { question: 'What?', kinds: [HERE], proposedKind: null, isRequired: true };

describe('VatSaleUtilities.resolveAsked', () => {
    test('starts a new item with the most likely answer, and with none where nothing says it', () => {
        expect(VatSaleUtilities.resolveAsked(undefined, AT_HOME, undefined)).toEqual(HERE.vats[0]);
        expect(VatSaleUtilities.resolveAsked(undefined, ABROAD, undefined)).toEqual(SERVICE.vats[0]);
        expect(VatSaleUtilities.resolveAsked(undefined, PRIVATE_ABROAD, undefined)).toBeUndefined();
        // the default of an app isn't an answer
        expect(VatSaleUtilities.resolveAsked({ rate: 19, categoryCode: 'S' }, PRIVATE_ABROAD, undefined)).toBeUndefined();
    });

    test('says what an item is that states the VAT of the proposal, with its own rate and reason', () => {
        const reduced: VatModel = { rate: 7, categoryCode: 'S' };
        const small: VatModel = { rate: 0, categoryCode: 'E', exemptionReason: 'Gemäß § 19 UStG ohne Umsatzsteuer.' };

        expect(VatSaleUtilities.resolveAsked(reduced, AT_HOME, undefined)).toEqual(HERE.vats[1]);
        expect(VatSaleUtilities.resolveAsked(small, { ...AT_HOME, kinds: [HERE_WITHOUT_VAT] }, undefined)).toEqual({ ...small, kind: 'TAXED_HERE' });
    });

    test('keeps an exemption the item states where nobody needs to say more, but not for a customer abroad', () => {
        const exempt: VatModel = { rate: 0, categoryCode: 'E', exemptionReason: '§ 4 Nr. 21 UStG' };

        expect(VatSaleUtilities.resolveAsked(exempt, AT_HOME, undefined)).toBe(exempt);
        expect(VatSaleUtilities.resolveAsked(exempt, { ...AT_HOME, proposedKind: null }, undefined)).toBe(exempt);
        expect(VatSaleUtilities.resolveAsked(exempt, ABROAD, undefined)).toEqual(SERVICE.vats[0]);
    });

    test('keeps what an item says it is, however it is stated', () => {
        const saved: VatModel = { rate: 0, categoryCode: 'E', exemptionReason: '§ 4 Nr. 21 UStG', kind: 'TAXED_HERE' };

        expect(VatSaleUtilities.resolveAsked(saved, AT_HOME, undefined)).toBe(saved);
        // even for a customer whose country changed since
        expect(VatSaleUtilities.resolveAsked(saved, ABROAD, undefined)).toBe(saved);
    });

    test('proposes again for another customer, but keeps what the user chose', () => {
        const [chosen] = RENT.vats;

        expect(VatSaleUtilities.resolveAsked(HERE.vats[1], ABROAD, AT_HOME)).toEqual(SERVICE.vats[0]);
        expect(VatSaleUtilities.resolveAsked(SERVICE.vats[0], AT_HOME, ABROAD)).toEqual(HERE.vats[0]);
        expect(VatSaleUtilities.resolveAsked(HERE.vats[1], PRIVATE_ABROAD, AT_HOME)).toBeUndefined();
        expect(VatSaleUtilities.resolveAsked(HERE.vats[1], AT_HOME, ABROAD)).toEqual(HERE.vats[1]);
        expect(VatSaleUtilities.resolveAsked(chosen, { ...ABROAD, kinds: [SERVICE, RENT] }, AT_HOME)).toEqual(chosen);
        // not among the answers for this customer
        expect(VatSaleUtilities.resolveAsked(chosen, ABROAD, AT_HOME)).toEqual(SERVICE.vats[0]);
    });

    test('states the VAT that is right for the new customer', () => {
        const withoutNumber: VatSaleKindModel = kindOf('SERVICE_TO_EU', { rate: 0, categoryCode: 'O', exemptionReason: 'Reverse charge' });
        const before: VatSaleQuestionModel = { ...ABROAD, kinds: [withoutNumber] };

        expect(VatSaleUtilities.resolveAsked(withoutNumber.vats[0], ABROAD, before)).toEqual(SERVICE.vats[0]);
    });
});

describe('VatSaleUtilities.resolveVat', () => {
    test('takes the reason of the new kind, as the one before names another provision', () => {
        expect(VatSaleUtilities.resolveVat(RENT.vats[0], CARE)).toEqual(CARE.vats[0]);
    });
});

describe('VatSaleUtilities.resolveQuery', () => {
    const day: Date = new Date('2027-03-31T00:00:00.000Z');

    test('asks once the country is complete, and takes whoever has a VAT ID for a business', () => {
        expect(VatSaleUtilities.resolveQuery(day, {})).toBeUndefined();
        expect(VatSaleUtilities.resolveQuery(day, { countryId: 'A' })).toBeUndefined();
        expect(VatSaleUtilities.resolveQuery(day, { countryId: 'AT', vatNumber: ' ' })).toEqual({ day, countryId: 'AT', isBusiness: false });
        expect(VatSaleUtilities.resolveQuery(day, { countryId: 'AT', company: true })).toEqual({ day, countryId: 'AT', isBusiness: true });
        expect(VatSaleUtilities.resolveQuery(day, { countryId: 'AT', company: false, vatNumber: ' ATU12345678 ' }))
            .toEqual({ day, countryId: 'AT', isBusiness: true, vatNumber: 'ATU12345678' });
    });
});

describe('VatSaleUtilities.resolveDay', () => {
    test('is the end of the period, else the day of performance, else the start of what recurs', () => {
        const [first, last, start]: Date[] = [new Date(2027, 2, 1), new Date(2027, 2, 31), new Date(2027, 3, 1)];

        expect(VatSaleUtilities.resolveDay({ performanceDate: first, performancePeriod: { start: first, end: last } }))
            .toEqual(new Date('2027-03-31T00:00:00.000Z'));
        expect(VatSaleUtilities.resolveDay({ performanceDate: first, performancePeriod: null })).toEqual(new Date('2027-03-01T00:00:00.000Z'));
        expect(VatSaleUtilities.resolveDay({ startsOn: start })).toEqual(new Date('2027-04-01T00:00:00.000Z'));
        expect(VatSaleUtilities.resolveDay({})).toBeUndefined();
    });
});
