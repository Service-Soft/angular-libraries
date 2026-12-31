import { describe, expect, test } from 'vitest';

import { ACCOUNT_IDS, ACCOUNTS } from '../fixtures/bookkeeping.fixtures';
import { BookkeepingAccountUtilities } from './bookkeeping-account.utilities';

describe('BookkeepingAccountUtilities', () => {
    test('names an account by its number and its name', () => {
        expect(BookkeepingAccountUtilities.getLabel({ number: '1200', name: 'Bank' })).toBe('1200 Bank');
    });

    test('offers the open accounts, and a closed one only while it is chosen already', () => {
        const values: string[] = BookkeepingAccountUtilities.resolveOptions(ACCOUNTS).map(option => option.value);
        expect(values).toContain(ACCOUNT_IDS.rent);
        expect(values).not.toContain(ACCOUNT_IDS.oldRent);

        const options: string[] = BookkeepingAccountUtilities.resolveOptions(ACCOUNTS, ACCOUNT_IDS.oldRent).map(option => option.label);
        expect(options).toContain('4211 Rent of the old office');
        expect(options).toHaveLength(ACCOUNTS.length - ACCOUNTS.filter(account => account.closedAt != undefined).length + 1);
    });
});