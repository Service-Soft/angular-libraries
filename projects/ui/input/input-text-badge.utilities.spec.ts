import { describe, expect, test } from 'vitest';

import { InputTextBadge } from './input-text-badge.model';
import { InputTextBadgeUtilities } from './input-text-badge.utilities';

const TEXT: string = 'Call [Ada] at [home] now';
const BADGES: InputTextBadge[] = [{ start: 5, length: 5 }, { start: 14, length: 6 }];

describe('InputTextBadgeUtilities.resolveFitting', () => {
    test('keeps the badges inside the text in their order, without those overlapping one before', () => {
        expect(InputTextBadgeUtilities.resolveFitting(TEXT, [...BADGES].reverse())).toEqual(BADGES);
        expect(InputTextBadgeUtilities.resolveFitting(TEXT, [...BADGES, { start: 7, length: 4 }, { start: 22, length: 5 }]))
            .toEqual(BADGES);
        expect(InputTextBadgeUtilities.resolveFitting(TEXT, [{ start: 3, length: 0 }])).toEqual([]);
    });
});

describe('InputTextBadgeUtilities.resolveEdit', () => {
    test('moves the badges after what is typed or deleted, and keeps the ones before', () => {
        expect(InputTextBadgeUtilities.resolveEdit(TEXT, `Please c${TEXT.slice(1)}`, 8, BADGES, true)).toEqual({
            value: `Please c${TEXT.slice(1)}`,
            badges: [{ start: 12, length: 5 }, { start: 21, length: 6 }],
            caret: undefined
        });
        expect(InputTextBadgeUtilities.resolveEdit(TEXT, TEXT.replace(' at ', ' '), 10, BADGES, true).badges)
            .toEqual([{ start: 5, length: 5 }, { start: 11, length: 6 }]);
    });

    test('keeps a badge whole when text is typed right before or after it', () => {
        const before: string = 'Call x[Ada] at [home] now';
        const after: string = 'Call [Ada]x at [home] now';

        expect(InputTextBadgeUtilities.resolveEdit(TEXT, before, 6, BADGES, true).badges[0]).toEqual({ start: 6, length: 5 });
        expect(InputTextBadgeUtilities.resolveEdit(TEXT, after, 11, BADGES, true).badges[0]).toEqual({ start: 5, length: 5 });
    });

    test('removes a badge as a whole when an edit cuts into it, with what was typed in its place', () => {
        // a backspace right after the badge
        expect(InputTextBadgeUtilities.resolveEdit(TEXT, 'Call [Ada at [home] now', 9, BADGES, true)).toEqual({
            value: 'Call  at [home] now',
            badges: [{ start: 9, length: 6 }],
            caret: 5
        });
        // a letter typed inside it, and a selection replaced that ends in it
        expect(InputTextBadgeUtilities.resolveEdit(TEXT, 'Call [Aida] at [home] now', 8, BADGES, true).value).toBe('Call i at [home] now');
        expect(InputTextBadgeUtilities.resolveEdit(TEXT, 'Call [Ada] at me] now', 16, BADGES, true)).toEqual({
            value: 'Call [Ada] at me now',
            badges: [{ start: 5, length: 5 }],
            caret: 16
        });
    });

    test('places the edit at the cursor, where a repeated letter leaves open which one changed', () => {
        const text: string = 'aa[b]';
        const badges: InputTextBadge[] = [{ start: 2, length: 3 }];

        expect(InputTextBadgeUtilities.resolveEdit(text, 'aaa[b]', 1, badges, true).badges).toEqual([{ start: 3, length: 3 }]);
    });

    test('only removes the badges an input method cuts into, without changing what it composes', () => {
        expect(InputTextBadgeUtilities.resolveEdit(TEXT, 'Call [Aida] at [home] now', 8, BADGES, false)).toEqual({
            value: 'Call [Aida] at [home] now',
            badges: [{ start: 15, length: 6 }],
            caret: undefined
        });
    });
});

describe('InputTextBadgeUtilities.resolveSelection', () => {
    test('moves the cursor past a badge in the direction it moved, and to its nearest end when it didn\'t move', () => {
        expect(InputTextBadgeUtilities.resolveSelection({ start: 6, end: 6 }, { start: 5, end: 5 }, BADGES)).toEqual({ start: 10, end: 10 });
        expect(InputTextBadgeUtilities.resolveSelection({ start: 9, end: 9 }, { start: 10, end: 10 }, BADGES)).toEqual({ start: 5, end: 5 });
        expect(InputTextBadgeUtilities.resolveSelection({ start: 6, end: 6 }, { start: 6, end: 6 }, BADGES)).toEqual({ start: 5, end: 5 });
        expect(InputTextBadgeUtilities.resolveSelection({ start: 12, end: 12 }, { start: 11, end: 11 }, BADGES)).toBeUndefined();
    });

    test('moves the end of a selection that moved past a badge, so the selection shrinks and grows over it', () => {
        expect(InputTextBadgeUtilities.resolveSelection({ start: 0, end: 7 }, { start: 0, end: 5 }, BADGES)).toEqual({ start: 0, end: 10 });
        expect(InputTextBadgeUtilities.resolveSelection({ start: 0, end: 9 }, { start: 0, end: 10 }, BADGES)).toEqual({ start: 0, end: 5 });
    });

    test('grows a selection made at once to the whole badges it ends in', () => {
        expect(InputTextBadgeUtilities.resolveSelection({ start: 6, end: 9 }, { start: 2, end: 2 }, BADGES)).toEqual({ start: 5, end: 10 });
        expect(InputTextBadgeUtilities.resolveSelection({ start: 0, end: TEXT.length }, { start: 3, end: 3 }, BADGES)).toBeUndefined();
    });
});

describe('InputTextBadgeUtilities.resolveSegments', () => {
    test('cuts the text into the badges and the text between them', () => {
        expect(InputTextBadgeUtilities.resolveSegments(TEXT, BADGES)).toEqual([
            { text: 'Call ', badge: false },
            { text: '[Ada]', badge: true },
            { text: ' at ', badge: false },
            { text: '[home]', badge: true },
            { text: ' now', badge: false }
        ]);
        expect(InputTextBadgeUtilities.resolveSegments('[Ada]', [{ start: 0, length: 5 }])).toEqual([{ text: '[Ada]', badge: true }]);
    });
});