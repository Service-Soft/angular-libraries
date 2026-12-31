import { describe, expect, test } from 'vitest';

import { BookkeepingContinuity } from './bookkeeping-continuity.type';
import { BookkeepingContinuityUtilities } from './bookkeeping-continuity.utilities';

describe('BookkeepingContinuityUtilities', () => {
    test.each<[BookkeepingContinuity, boolean]>([
        ['CONTINUOUS', true],
        ['FINISHED', false]
    ])('takes %s from the api and gives it back', (continuity, isContinuous) => {
        expect(BookkeepingContinuityUtilities.findContinuity({ isContinuous })).toBe(continuity);
        expect(BookkeepingContinuityUtilities.toModel(continuity)).toEqual({ isContinuous });
    });

    test('says nothing while it isn\'t known', () => {
        // eslint-disable-next-line unicorn/no-null -- the api answers null
        expect(BookkeepingContinuityUtilities.findContinuity({ isContinuous: null })).toBeUndefined();
        expect(BookkeepingContinuityUtilities.toModel(undefined)).toEqual({});
    });
});
