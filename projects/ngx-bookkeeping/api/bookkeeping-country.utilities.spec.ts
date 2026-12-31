import { describe, expect, test } from 'vitest';

import { BookkeepingCountryUtilities } from './bookkeeping-country.utilities';

describe('BookkeepingCountryUtilities', () => {
    test('offers the countries by their names in the language of the app, with one that is no country', () => {
        const labels: string[] = BookkeepingCountryUtilities.resolveOptions('de', 'QQ').map(({ label }) => label);
        expect(labels.slice(0, 2)).toEqual(['Afghanistan', 'Ägypten']);
        expect(BookkeepingCountryUtilities.resolveOptions('en', 'QQ').map(({ value }) => value)).toContain('QQ');
        expect(BookkeepingCountryUtilities.resolveOptions('en', 'IE').filter(({ value }) => value === 'IE')).toEqual([{ label: 'Ireland', value: 'IE' }]);
        expect(BookkeepingCountryUtilities.resolveName('GR', 'de')).toBe('Griechenland');
        expect(BookkeepingCountryUtilities.resolveName('Irland', 'de')).toBe('Irland');
    });

    test.each([
        ['one that is typed', 'IE', undefined, 'IE'],
        ['another one', 'el123456789', 'DE123456789', 'GR'],
        ['none for a corrected digit', 'DE123456780', 'DE123456789', undefined],
        ['none for an emptied VAT ID', '', 'DE123456789', undefined],
        ['none without a country', 'EU372000041', 'DE123456789', undefined]
    ])('fills in the country of a changed VAT ID: %s', (_, vatId, previous, countryId) => {
        expect(BookkeepingCountryUtilities.findIdOfNewVatId(vatId, previous)).toBe(countryId);
    });
});