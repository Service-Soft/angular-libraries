import { InputDatePart } from '@service-soft/ui/input';
import { describe, expect, test } from 'vitest';

import { InputDateUtilities } from './input-date.utilities';

const ENGLISH: Record<InputDatePart, string> = { year: 'YYYY', month: 'MM', day: 'DD', hour: 'hh', minute: 'mm' };

const GERMAN: Record<InputDatePart, string> = { year: 'JJJJ', month: 'MM', day: 'TT', hour: 'hh', minute: 'mm' };

describe('InputDateUtilities', () => {
    test('writes the placeholder as the parts of a date in the order and with the separators of the language', () => {
        expect(InputDateUtilities.resolvePlaceholder(InputDateUtilities.resolveFormat('en-US', 'date'), ENGLISH)).toBe('MM/DD/YYYY');
        expect(InputDateUtilities.resolvePlaceholder(InputDateUtilities.resolveFormat('de', 'date'), GERMAN)).toBe('TT.MM.JJJJ');
        expect(InputDateUtilities.resolvePlaceholder(InputDateUtilities.resolveFormat('en-GB', 'date'), ENGLISH)).toBe('DD/MM/YYYY');
    });

    test('writes the time of the placeholder with both periods of a 12-hour clock', () => {
        expect(InputDateUtilities.resolvePlaceholder(InputDateUtilities.resolveFormat('en-US', 'datetime-local'), ENGLISH))
            // Intl separates the period with a narrow no-break space
            .toBe('MM/DD/YYYY, hh:mm AM/PM');
        expect(InputDateUtilities.resolvePlaceholder(InputDateUtilities.resolveFormat('de', 'datetime-local'), GERMAN))
            .toBe('TT.MM.JJJJ, hh:mm');
    });
});
