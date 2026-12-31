import { TestBed } from '@angular/core/testing';
import { BOOKKEEPING_CONFIG, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { StringOption } from '@service-soft/ngx-entity/entity';
import { describe, expect, test } from 'vitest';

import { BOOKKEEPING_BASE_URL } from '../fixtures/bookkeeping.fixtures';
import { InvoiceReplacementUtilities } from './invoice-replacement.utilities';

function resolveOptions(offeredNumbers: string[]): StringOption[] {
    TestBed.configureTestingModule({ providers: [provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })] });
    return InvoiceReplacementUtilities.resolveOptions(offeredNumbers, TestBed.inject(BOOKKEEPING_CONFIG).labels.vat);
}

describe('InvoiceReplacementUtilities', () => {
    test('offers each cancelled invoice, none and others, and resolves what is chosen', () => {
        // an invoice whose number reads like one of the other options
        const options: StringOption[] = resolveOptions(['RE-1', 'NONE']);

        expect(options.map(({ label }) => label)).toEqual(['RE-1', 'NONE', 'None, it is for something else', 'Several, or another one']);
        expect(options.map(({ value }) => InvoiceReplacementUtilities.resolveNumbers({ replaces: value, replacedNumbers: ['RE-7', 'RE-8'] })))
            .toEqual([['RE-1'], ['NONE'], [], ['RE-7', 'RE-8']]);
    });

    test('resolves nothing while the user said too little', () => {
        const other: string | undefined = resolveOptions([]).at(-1)?.value;

        expect(InvoiceReplacementUtilities.isOther(other)).toBe(true);
        expect(InvoiceReplacementUtilities.resolveNumbers({ replaces: other, replacedNumbers: [] })).toBeUndefined();
        expect(InvoiceReplacementUtilities.resolveNumbers({ replaces: other })).toBeUndefined();
        expect(InvoiceReplacementUtilities.resolveNumbers({ replacedNumbers: ['RE-7'] })).toBeUndefined();
    });
});