import { describe, expect, test } from 'vitest';

import { BookkeepingFileUtilities } from './bookkeeping-file.utilities';

describe('BookkeepingFileUtilities', () => {
    test('finds the name of a file in its content disposition, also one beyond ASCII', () => {
        expect(BookkeepingFileUtilities.findFileName('attachment; filename="journal.pdf"')).toBe('journal.pdf');
        expect(BookkeepingFileUtilities.findFileName('attachment; filename="_-2026.zip"; filename*=UTF-8\'\'%C3%A4-2026.zip')).toBe('ä-2026.zip');
        // eslint-disable-next-line unicorn/no-null -- a response without the header answers null
        expect(BookkeepingFileUtilities.findFileName(null)).toBeUndefined();
    });
});
