import { describe, expect, expectTypeOf, test } from 'vitest';

import { EntityCallbackSet, UntranslatedEntityCallbackSet } from './entity-callback-set.model';
import { EntityCallbacksUtilities } from './entity-callbacks.utilities';
import { EntityProblem } from './entity-problem.model';
import { EntityRuleProblem } from './entity-rule-problem.model';

type Invoice = {
    status: 'draft' | 'issued',
    dueDate?: Date,
    tags: string[],
    positions: object[]
};

describe('EntityCallbacksUtilities', () => {
    test('names each callback like the references of a definition', () => {
        const required: (invoice: Partial<Invoice>) => boolean = invoice => invoice.status === 'issued';
        const dueDateFilter: (day: Date) => boolean = day => day.getDay() !== 0;
        const loadTags: () => Promise<string[]> = async () => await Promise.resolve(['urgent']);
        const total: (position: object) => string = () => '0 €';
        const set: EntityCallbackSet = EntityCallbacksUtilities.define<Invoice>('Invoice', {
            dueDate: { required, filter: dueDateFilter },
            tags: { items: { loadOptions: loadTags } },
            positions: { columns: { total: { value: total } } }
        });

        expect(set.entityName).toBe('Invoice');
        expect([...set.callbacks]).toEqual([
            ['Invoice.dueDate.required', required],
            ['Invoice.dueDate.filter', dueDateFilter],
            ['Invoice.tags.items.loadOptions', loadTags],
            ['Invoice.positions.columns.total.value', total]
        ]);
    });
});
describe('EntityCallbackSet', () => {
    type Note = { text: string, private: boolean };
    const display: (note: Partial<Note>) => boolean = note => note.private !== true;
    const set: EntityCallbackSet<Note> = EntityCallbacksUtilities.define<Note>('Note', { text: { display } });

    test('gets a callback by its property and field, to give it to a decorator as well', () => {
        expect(set.get('text', 'display')).toBe(display);
        expect(set.findName(display)).toBe('Note.text.display');
        expect(() => set.get('text', 'required'))
            .toThrow('Note has no callback text.required. Did you forget it in EntityCallbacksUtilities.define?');
    });

    test('negates a condition as one function, which it tells the name of', () => {
        const negated: (note: Partial<Note>) => boolean = set.getNegated('text', 'display');

        expect(set.getNegated('text', 'display')).toBe(negated);
        expect(negated({ private: true })).toBe(true);
        expect(negated({ private: false })).toBe(false);
        expect(set.findNegatedName(negated)).toBe('Note.text.display');
        expect(set.findName(negated)).toBeUndefined();
        expect(set.findNegatedName(display)).toBeUndefined();
    });
});
describe('EntityCallbackSet of a oneOf', () => {
    type Customer = { contact: { shape: 'email', value: string } | { shape: 'phone', value: string } };
    const validate: (phone: string) => string | undefined = phone => phone.startsWith('+') ? undefined : 'Start with the country code.';
    const set: EntityCallbackSet<Customer> = EntityCallbacksUtilities.define<Customer>('Customer', {
        contact: { shapes: { phone: { validate } } }
    });

    test('names the callbacks of a shape by its path, and gets one typed by the value of the shape', () => {
        expect(set.findName(validate)).toBe('Customer.contact.shapes.phone.validate');
        expect(set.getShape('contact', 'phone', 'validate')).toBe(validate);
        expectTypeOf(set.getShape('contact', 'phone', 'validate'))
            .toEqualTypeOf<(text: string, entity: Partial<Customer>, parent?: object) => string | undefined>();
        expect(() => set.getShape('contact', 'email', 'validate'))
            .toThrow('Customer has no callback contact.shapes.email.validate. Did you forget it in EntityCallbacksUtilities.define?');
        // @ts-expect-error the oneOf has no such shape
        expect(() => set.getShape('contact', 'fax', 'validate')).toThrow();
    });
});

describe('EntityCallbackSet of oneOf items', () => {
    type Contact = { shape: 'email', value: string } | { shape: 'phone', value: string };
    type Customer = { contacts: Contact[] };
    const validate: (phone: string) => string | undefined = phone => phone.startsWith('+') ? undefined : 'Start with the country code.';
    const set: EntityCallbackSet<Customer> = EntityCallbacksUtilities.define<Customer>('Customer', {
        contacts: { items: { shapes: { phone: { validate } } } }
    });

    test('names the callbacks of a shape of the items by its path, and gets one typed by the value of the shape and the item', () => {
        expect(set.findName(validate)).toBe('Customer.contacts.items.shapes.phone.validate');
        expect(set.getItemShape('contacts', 'phone', 'validate')).toBe(validate);
        expectTypeOf(set.getItemShape('contacts', 'phone', 'validate'))
            .toEqualTypeOf<(text: string, entity: Partial<Contact>, parent?: object) => string | undefined>();
        expect(() => set.getItemShape('contacts', 'email', 'validate'))
            .toThrow('Customer has no callback contacts.items.shapes.email.validate. Did you forget it in EntityCallbacksUtilities.define?');
        // @ts-expect-error the items have no such shape
        expect(() => set.getItemShape('contacts', 'fax', 'validate')).toThrow();
    });
});
describe('EntityCallbackSet of an entity as a whole', () => {
    type Entry = { debit: number, credit: number };
    type Translated = string & { translated: true };
    const translate: (text: string) => Translated = text => text as Translated;
    // what withRule infers from the rule below
    type EntryProblem = { readonly property: 'debit', readonly code: 'negative' }
        | { readonly code: 'unbalanced', readonly values: { readonly difference: number } };
    const rules: UntranslatedEntityCallbackSet<Entry, EntryProblem> = EntityCallbacksUtilities
        .define<Entry>('Entry', {})
        .withRule(entry => {
            if (entry.debit < 0) {
                return [{ property: 'debit', code: 'negative' }];
            }
            return entry.debit === entry.credit ? [] : [{ code: 'unbalanced', values: { difference: entry.debit - entry.credit } }];
        });
    const set: EntityCallbackSet<Entry, Translated> = rules.translate({
        unbalanced: ({ difference }) => translate(`Debits and credits differ by ${difference}.`),
        negative: () => translate('Can\'t be negative.')
    });

    test('names the rule of the entity by the entity alone, and translates its problems by their codes', () => {
        const rule: ((entity: Entry) => EntityProblem<Entry, Translated>[]) | undefined = set.findEntityCallback('validate');
        expect(rule == undefined ? undefined : set.findName(rule)).toBe('Entry.validate');
        expect(rule?.({ debit: 100, credit: 90 })).toEqual([{ code: 'unbalanced', message: 'Debits and credits differ by 10.' }]);
        expect(rule?.({ debit: -1, credit: -1 })).toEqual([{ property: 'debit', code: 'negative', message: 'Can\'t be negative.' }]);
        expect(rule?.({ debit: 1, credit: 1 })).toEqual([]);
        expect(EntityCallbacksUtilities.define<Entry>('Entry', {}).findEntityCallback('validate')).toBeUndefined();
        expect(() => set.withRule(() => [])).toThrow('Entry has a rule already.');
    });

    test('types the messages by the codes of the rule and the values of their problems', () => {
        const untranslated: UntranslatedEntityCallbackSet<Entry, Exclude<EntryProblem, { code: 'negative' }>> = EntityCallbacksUtilities
            .define<Entry>('Entry', {})
            .withRule(entry => entry.debit === entry.credit ? [] : [{ code: 'unbalanced', values: { difference: entry.debit - entry.credit } }]);
        const frontend: EntityCallbackSet<Entry> = untranslated.translate({ unbalanced: ({ difference }) => `${difference}` });
        expectTypeOf(frontend).toExtend<EntityCallbackSet>();
        expectTypeOf(set).toExtend<EntityCallbackSet<unknown, Translated>>();
        expectTypeOf(EntityCallbacksUtilities.define<Entry>('Entry', {})).toExtend<EntityCallbackSet<unknown, Translated>>();
        // a set translated with plain texts is no set of the messages of an api
        expectTypeOf(frontend).not.toExtend<EntityCallbackSet<unknown, Translated>>();
        // a set whose rule has no messages yet is no set of callbacks
        expectTypeOf(untranslated).not.toExtend<EntityCallbackSet>();
        expectTypeOf(rules.translate)
            .parameter(0)
            .toEqualTypeOf<{
            negative: (values: undefined) => string,
            unbalanced: (values: { readonly difference: number }) => string
        }>();
        // @ts-expect-error a code left out
        rules.translate({ unbalanced: () => '' });
        // @ts-expect-error a code misspelled
        rules.translate({ unbalanced: () => '', negativ: () => '' });
        // @ts-expect-error a value the problem doesn't have
        rules.translate({ unbalanced: ({ amount }) => `${amount}`, negative: () => '' });
        // @ts-expect-error a property the entity doesn't have
        EntityCallbacksUtilities.define<Entry>('Entry', {}).withRule(() => [{ property: 'debt', code: 'negative' }]);
        const loose: UntranslatedEntityCallbackSet<Entry, EntityRuleProblem<Entry>> = EntityCallbacksUtilities
            .define<Entry>('Entry', {})
            .withRule((): EntityRuleProblem<Entry>[] => []);
        // @ts-expect-error codes that aren't literal types
        loose.translate({ any: () => '' });
    });
});