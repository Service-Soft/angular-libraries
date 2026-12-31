import { describe, expect, test } from 'vitest';

import { CallbackReferenceUtilities } from './callback-reference.utilities';

describe('CallbackReferenceUtilities', () => {
    test('names a callback by its entity, property and field', () => {
        expect(CallbackReferenceUtilities.createReference('Invoice', 'dueDate', 'required'))
            .toEqual({ callback: 'Invoice.dueDate.required' });
        expect(CallbackReferenceUtilities.createReference('Invoice', 'tags', 'items.loadOptions'))
            .toEqual({ callback: 'Invoice.tags.items.loadOptions' });
    });

    test('tells a reference from the values a definition holds otherwise', () => {
        expect(CallbackReferenceUtilities.isReference({ callback: 'Task.dueDate.after' })).toBe(true);
        // survives being sent, like every definition
        expect(CallbackReferenceUtilities.isReference(JSON.parse('{"callback":"Task.dueDate.after"}'))).toBe(true);
        expect(CallbackReferenceUtilities.isReference(true)).toBe(false);
        expect(CallbackReferenceUtilities.isReference('Due date')).toBe(false);
        expect(CallbackReferenceUtilities.isReference(undefined)).toBe(false);
        expect(CallbackReferenceUtilities.isReference({ source: '^\\d+$', flags: '' })).toBe(false);
        expect(CallbackReferenceUtilities.isReference({ callback: 42 })).toBe(false);
    });
});