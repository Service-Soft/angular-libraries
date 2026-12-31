import { describe, expect, test } from 'vitest';

import { BookkeepingCurrencyUtilities } from './bookkeeping-currency.utilities';

describe('BookkeepingCurrencyUtilities', () => {
    test('offers the currencies by their codes with their names in the language of the app', () => {
        const options: { label: string, value: string }[] = BookkeepingCurrencyUtilities.resolveOptions('de', 'USD');

        expect(options.filter(({ value }) => ['EUR', 'USD'].includes(value))).toEqual([
            { label: 'EUR Euro', value: 'EUR' },
            { label: 'USD US-Dollar', value: 'USD' }
        ]);
        expect(options.map(({ value }) => value)).toEqual([...new Set(options.map(({ value }) => value))].sort((a, b) => a.localeCompare(b, 'en')));
    });

    test.each(['XTS', 'dollars'])('offers the currency of an expense that isn\'t one of them, %s', currency => {
        expect(BookkeepingCurrencyUtilities.resolveOptions('en', currency)[0]?.value).toBe(currency);
        expect(BookkeepingCurrencyUtilities.resolveOptions('en', undefined).map(({ value }) => value)).not.toContain(currency);
    });
});
