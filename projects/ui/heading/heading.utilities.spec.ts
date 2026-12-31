import { describe, expect, test } from 'vitest';

import { HeadingLevel } from './heading-level.type';
import { HeadingUtilities } from './heading.utilities';

describe('HeadingUtilities', () => {
    test('resolves the level of the sections below a heading, one deeper and at most 6', () => {
        const levels: HeadingLevel[] = [1, 2, 3, 4, 5, 6];
        expect(levels.map(level => HeadingUtilities.resolveSubLevel(level))).toEqual([2, 3, 4, 5, 6, 6]);
    });
});