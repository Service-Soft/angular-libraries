import { Injector, runInInjectionContext } from '@angular/core';

import { ArrayItemMetadata } from './array-property-metadata.model';
import { NumberArrayItemMetadata, StringArrayItemMetadata } from './chips-array-item-metadata.model';
import { DateDisplayStyle } from './date-property-metadata.model';
import { EntityClass } from './entity-class.type';
import { EntityOptionsLoader } from './entity-options-loader.type';
import { EntityTextLabels } from './entity-text-labels.model';
import { EntityUtilities } from './entity.utilities';
import { LoadedOption } from './loaded-option.model';
import { ManyToManyPropertyMetadata } from './many-to-many-property-metadata.model';
import { NumberOption, NumberPropertyMetadata } from './number-property-metadata.model';
import { ObjectOption } from './object-option.model';
import { ObjectPropertyMetadata } from './object-property-metadata.model';
import { OneOfPropertyMetadata } from './one-of-property-metadata.model';
import { PropertyMetadata } from './property-metadata.type';
import { ResolvedOneOfShape } from './resolved-one-of-shape.model';
import { StringOption, StringPropertyMetadata } from './string-property-metadata.model';

/**
 * Turns the values of entities into the texts that show them, like in a table.
 */
export abstract class EntityTextUtilities {
    /**
     * Resolves the text of a value of a property: a number and a date in the locale, a boolean as yes or no, the
     * member of an enum by its label, the other entity of a relation by its label, an object of a select by the label
     * of its option, an inline object by the texts of its values, a oneOf as the shape it is, a date range by its start and end, a file by its
     * name, and an array by the texts of its items. A custom property shows a text as it is, anything else as nothing.
     * @param metadata - What the property says about itself.
     * @param value - The value.
     * @param entity - The entity the value is of, which the options of a select may depend on.
     * @param labels - The texts of booleans.
     * @param locale - The locale numbers and dates are formatted in.
     * @param injector - The injector of the view that shows the text, which the options of a select and the conditions
     * of the properties of an object run in.
     * @returns The text, empty for no value.
     */
    static resolveText<T>(
        metadata: PropertyMetadata<T>,
        value: unknown,
        entity: Partial<T>,
        labels: EntityTextLabels,
        locale: string,
        injector: Injector
    ): string {
        // a relation shows the label of the other entity, when the read included it.
        if (EntityUtilities.isToOneRelation(metadata)) {
            return typeof value === 'object' && value != undefined ? EntityUtilities.resolveRelationLabel(metadata, value) : '';
        }
        if (metadata.type === 'object' || metadata.type === 'oneOf') {
            return this.resolveNestedText(metadata, value, entity, labels, locale, injector);
        }
        if (metadata.type === 'dateRange') {
            return this.resolveRangeText(value, metadata.displayStyle, locale);
        }
        if (metadata.type === 'file') {
            return this.resolveFileText(value);
        }
        if (metadata.type === 'manyToMany') {
            return this.resolveRelatedText(metadata, value);
        }
        if (metadata.type === 'array') {
            const items: unknown[] = Array.isArray(value) ? value : [];
            return items.map(item => this.resolveItemText(metadata.items, item, labels, locale, injector)).filter(text => text !== '')
                .join(', ');
        }
        // a value of another type than its property says, like one a custom route answers, shows nothing.
        return this.isPropertyValue(value) ? this.resolveValueText(metadata, value, entity, labels, locale, injector) : '';
    }

    /**
     * Resolves the text of a value of a property like resolveText, and that of a property whose options load, like from
     * the server, by the labels of its options, which it loads for that.
     * @param metadata - What the property says about itself.
     * @param value - The value.
     * @param entity - The entity the value is of, which the options are loaded with.
     * @param labels - The texts of booleans.
     * @param locale - The locale numbers and dates are formatted in.
     * @param injector - The injector the options are loaded in, like the one of the form.
     * @returns The text, empty for no value.
     */
    static async resolveLoadedText<T>(
        metadata: PropertyMetadata<T>,
        value: unknown,
        entity: Partial<T>,
        labels: EntityTextLabels,
        locale: string,
        injector: Injector
    ): Promise<string> {
        const options: LoadedOption[] | undefined = await this.findLoadedOptions(metadata, entity, injector);
        if (options == undefined) {
            return this.resolveText(metadata, value, entity, labels, locale, injector);
        }
        // a value no option has, like one the options no longer offer, shows as it is.
        const items: unknown[] = Array.isArray(value) ? value : [value];
        return items
            .map(item => options.find(option => EntityUtilities.isEqual(option.value, item))?.label
                ?? (typeof item === 'string' || typeof item === 'number' ? String(item) : ''))
            .filter(text => text !== '')
            .join(', ');
    }

    /**
     * Resolves the text of an item of an array: a string, a number in the locale, the member of an enum by its label, a
     * date or a date range in the locale, an object by the texts of its values, zibri's `{ shape, value }` by its value.
     * @param items - What the items of the array say about themselves.
     * @param item - The item.
     * @param labels - The texts of booleans inside an object.
     * @param locale - The locale numbers and dates are formatted in.
     * @param injector - The injector of the view that shows the text, which the conditions of the properties of an
     * object run in.
     * @returns The text, empty for an item of another type.
     */
    static resolveItemText<T>(
        items: ArrayItemMetadata<T>,
        item: unknown,
        labels: EntityTextLabels,
        locale: string,
        injector: Injector
    ): string {
        switch (items.type) {
            case 'string':
            case 'number': {
                return this.resolveChipText(items, item, locale);
            }
            case 'date': {
                return item instanceof Date ? this.resolveDateText(item, items.displayStyle, locale) : '';
            }
            case 'dateRange': {
                return this.resolveRangeText(item, items.displayStyle, locale);
            }
            case 'object': {
                return typeof item === 'object' && item != undefined
                    ? this.resolveValuesText(items.cls(), item, labels, locale, injector)
                    : '';
            }
            case 'oneOf': {
                const shape: ResolvedOneOfShape<object> | undefined = EntityUtilities.resolveOneOfShape(items, item, {});
                return shape == undefined ? '' : this.resolveText(shape.metadata, shape.value, {}, labels, locale, injector);
            }
        }
    }

    /**
     * Resolves the text of a date in a locale: the day, and its time for a datetime.
     * @param date - The date.
     * @param displayStyle - Whether it is a day, or a day and a time of it.
     * @param locale - The locale.
     * @returns The text.
     */
    static resolveDateText(date: Date, displayStyle: DateDisplayStyle, locale: string): string {
        const time: Intl.DateTimeFormatOptions = displayStyle === 'datetime' ? { timeStyle: 'short' } : {};
        return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', ...time }).format(date);
    }

    // the options a property loads, as labels and values, undefined for a property that loads none.
    private static async findLoadedOptions<T>(
        metadata: PropertyMetadata<T>,
        entity: Partial<T>,
        injector: Injector
    ): Promise<LoadedOption[] | undefined> {
        if (metadata.type === 'number' || metadata.type === 'object') {
            const load: EntityOptionsLoader<T, LoadedOption> | undefined = metadata.loadOptions;
            return load == undefined ? undefined : await runInInjectionContext(injector, () => load(entity));
        }
        // strings, and the strings of an array.
        const items: ArrayItemMetadata<T> | undefined = metadata.type === 'array' ? metadata.items : undefined;
        const load: EntityOptionsLoader<T, string | StringOption> | undefined = metadata.type === 'string'
            ? metadata.loadOptions
            : items?.type === 'string' ? items.loadOptions : undefined;
        return load == undefined
            ? undefined
            : EntityUtilities.resolveStringOptions(await runInInjectionContext(injector, () => load(entity)));
    }

    // a string by the label of its option, a number in the locale, or the member of an enum by its label.
    private static resolveChipText<T>(items: StringArrayItemMetadata<T> | NumberArrayItemMetadata, item: unknown, locale: string): string {
        if (items.enum != undefined) {
            return EntityUtilities.resolveEnumMembers(items.enum, items.enumLabels).find(member => member.value === item)?.label
                ?? String(item);
        }
        if (typeof item === 'number') {
            return new Intl.NumberFormat(locale).format(item);
        }
        if (typeof item !== 'string') {
            return '';
        }
        const options: StringOption[] = items.type === 'string' ? EntityUtilities.resolveStringOptions(items.options ?? []) : [];
        return options.find(option => option.value === item)?.label ?? item;
    }

    // the start and the end, with a dash between them.
    private static resolveRangeText(item: unknown, displayStyle: DateDisplayStyle, locale: string): string {
        if (typeof item !== 'object' || item == undefined) {
            return '';
        }
        const [start, end] = [Reflect.get(item, 'start'), Reflect.get(item, 'end')].map((date: unknown) => {
            return date instanceof Date ? this.resolveDateText(date, displayStyle, locale) : undefined;
        });
        return start == undefined || end == undefined ? '' : `${start} – ${end}`;
    }

    // an object, or the value of a oneOf as the shape it is.
    private static resolveNestedText<T>(
        metadata: ObjectPropertyMetadata<T> | OneOfPropertyMetadata<T>,
        value: unknown,
        entity: Partial<T>,
        labels: EntityTextLabels,
        locale: string,
        injector: Injector
    ): string {
        if (metadata.type === 'object') {
            return typeof value === 'object' && value != undefined
                ? this.resolveObjectText(metadata, value, entity, labels, locale, injector)
                : '';
        }
        const shape: ResolvedOneOfShape<T> | undefined = EntityUtilities.resolveOneOfShape(metadata, value, entity);
        return shape == undefined ? '' : this.resolveText(shape.metadata, shape.value, entity, labels, locale, injector);
    }

    // the label of the option, or the texts of the shown properties.
    private static resolveObjectText<T>(
        metadata: ObjectPropertyMetadata<T>,
        value: object,
        entity: Partial<T>,
        labels: EntityTextLabels,
        locale: string,
        injector: Injector
    ): string {
        const given: ObjectPropertyMetadata<T>['options'] = metadata.options;
        if (given == undefined) {
            return this.resolveValuesText(metadata.cls(), value, labels, locale, injector);
        }
        const options: ObjectOption<object>[] = typeof given === 'function' ? runInInjectionContext(injector, () => given(entity)) : given;
        return options.find(option => EntityUtilities.isEqual(option.value, value))?.label ?? '';
    }

    // the texts of the properties of an object that show, which may be empty, joined.
    private static resolveValuesText(
        cls: EntityClass<object>,
        value: object,
        labels: EntityTextLabels,
        locale: string,
        injector: Injector
    ): string {
        return EntityUtilities.resolveProperties(cls)
            .filter(property => EntityUtilities.resolveCondition(property.metadata.display, value, injector))
            .map(property => this.resolveText(property.metadata, Reflect.get(value, property.key), value, labels, locale, injector))
            .filter(text => text !== '')
            .join(', ');
    }

    // the label of the option of a number, or undefined for one no option has.
    private static findNumberOptionLabel<T>(
        metadata: NumberPropertyMetadata<T>,
        value: number,
        entity: Partial<T>,
        injector: Injector
    ): string | undefined {
        const given: NumberPropertyMetadata<T>['options'] = metadata.options;
        const options: NumberOption[] = typeof given === 'function' ? runInInjectionContext(injector, () => given(entity)) : given ?? [];
        return options.find(option => option.value === value)?.label;
    }

    // the labels of the other entities of a relation through a join table, as the read included them.
    private static resolveRelatedText<T>(metadata: ManyToManyPropertyMetadata<T>, value: unknown): string {
        const related: unknown[] = Array.isArray(value) ? value : [];
        return related
            .flatMap(item => typeof item === 'object' && item != undefined ? [EntityUtilities.resolveRelationLabel(metadata, item)] : [])
            .filter(text => text !== '')
            .join(', ');
    }

    // a FileReference and a File are both named.
    private static resolveFileText(value: unknown): string {
        const name: unknown = typeof value === 'object' && value != undefined ? Reflect.get(value, 'name') : undefined;
        return typeof name === 'string' ? name : '';
    }

    // whether a value is of a type a property that isn't a relation can have.
    private static isPropertyValue(value: unknown): value is string | number | boolean | Date {
        return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value instanceof Date;
    }

    // the text of a value of a type a property can have. A string or a number of an option shows its label, one of
    // loaded options its value, as a table can't wait for them.
    private static resolveValueText<T>(
        metadata: PropertyMetadata<T>,
        value: string | number | boolean | Date,
        entity: Partial<T>,
        labels: EntityTextLabels,
        locale: string,
        injector: Injector
    ): string {
        if ((metadata.type === 'string' || metadata.type === 'number') && metadata.enum != undefined) {
            return EntityUtilities.resolveEnumMembers(metadata.enum, metadata.enumLabels).find(member => member.value === value)?.label
                ?? String(value);
        }
        if (metadata.type === 'number' && typeof value === 'number') {
            return this.findNumberOptionLabel(metadata, value, entity, injector) ?? new Intl.NumberFormat(locale).format(value);
        }
        const stringOptions: StringPropertyMetadata<T>['options'] = metadata.type === 'string' ? metadata.options : undefined;
        if (stringOptions != undefined && typeof value === 'string') {
            const options: (string | StringOption)[] = typeof stringOptions === 'function'
                ? runInInjectionContext(injector, () => stringOptions(entity))
                : stringOptions;
            return EntityUtilities.resolveStringOptions(options).find(option => option.value === value)?.label ?? value;
        }
        // the answers of a select of the property, else yes or no.
        if (metadata.type === 'boolean') {
            return value === true ? metadata.trueLabel ?? labels.yesLabel : metadata.falseLabel ?? labels.noLabel;
        }
        if (metadata.type === 'date' && value instanceof Date) {
            return this.resolveDateText(value, metadata.displayStyle, locale);
        }
        return typeof value === 'string' ? value : '';
    }
}