import { inject, Injector } from '@angular/core';

import { ArrayItemMetadata, ArrayItemMetadataInput, ArrayPropertyMetadata, ArrayPropertyMetadataInput } from './array-property-metadata.model';
import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { BooleanPropertyMetadata, BooleanPropertyMetadataInput } from './boolean-property-metadata.model';
import { StringArrayItemMetadataInput } from './chips-array-item-metadata.model';
import { CustomPropertyMetadataInput } from './custom-property-metadata.model';
import { DatePropertyMetadata, DatePropertyMetadataInput } from './date-property-metadata.model';
import { DateRangePropertyMetadata, DateRangePropertyMetadataInput } from './date-range-property-metadata.model';
import { EntityAction } from './entity-action.model';
import { EntityPropertyDecorator } from './entity-property-decorator.type';
import { EntityUtilities } from './entity.utilities';
import { FilePropertyMetadataInput } from './file-property-metadata.model';
import { ManyToManyPropertyMetadataInput } from './many-to-many-property-metadata.model';
import { NumberPropertyMetadata, NumberPropertyMetadataInput } from './number-property-metadata.model';
import { ObjectPropertyMetadata, ObjectPropertyMetadataInput } from './object-property-metadata.model';
import { OneOfPropertyMetadataInput, OneOfShapeMetadata, OneOfShapeMetadataInput } from './one-of-property-metadata.model';
import { OneToManyPropertyMetadataInput } from './one-to-many-property-metadata.model';
import { PropertyMetadata } from './property-metadata.type';
import { PropertyRegistryUtilities } from './property-registry.utilities';
import { PropertyText } from './property-text.type';
import { ResolvedRelationColumn } from './relation-column.model';
import { StringPropertyMetadata, StringPropertyMetadataInput } from './string-property-metadata.model';
import { ToOnePropertyMetadataInput } from './to-one-property-metadata.model';

/**
 * What a shape of a oneOf takes from its property, unless it sets it itself.
 */
type InheritedKey = 'description' | 'required' | 'display' | 'readonly' | 'locked' | 'omitForCreate' | 'omitForUpdate'
    | 'defaultWidths' | 'position';

/**
 * What a shape of a oneOf starts with: the label it shows, and what it takes from its property.
 */
type ShapeBase<T> = Partial<Pick<BasePropertyMetadataInput<T, unknown>, InheritedKey>>
    & Pick<BasePropertyMetadataInput<T, unknown>, 'displayName'>;

// the keys of InheritedKey, which the decorator copies from the property.
const INHERITED_KEYS: InheritedKey[] = [
    'description',
    'required',
    'display',
    'readonly',
    'locked',
    'omitForCreate',
    'omitForUpdate',
    'defaultWidths',
    'position'
];

/**
 * The decorators that describe the properties of an entity class, named and configured like the ones of zibri, plus
 * what the form and the table need, like the label:
 * ```ts
 * class Task {
 *     @Property.string({ displayName: 'Title', minLength: 3 })
 *     title!: string;
 * }
 * ```
 * A condition that depends on the entity gets it typed by the class the decorator is in:
 * `@Property.boolean({ displayName: 'Done', readonly: task => task.archived })`.
 */
export abstract class Property {
    /**
     * Describes a string property.
     * @param data - The label, and every other value that differs from its default.
     * @returns The decorator.
     * @throws {Error} When it shows segmented or as cards without an enum, as a dropdown without options, or searches its
     * options and has others as well.
     */
    static string<T extends object>(data: StringPropertyMetadataInput<T>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>(this.resolveString(data));
    }

    private static resolveString<T>(data: StringPropertyMetadataInput<T>): StringPropertyMetadata<T> {
        const metadata: StringPropertyMetadata<T> = {
            ...this.resolveBase(data),
            type: 'string',
            displayStyle: 'line',
            format: undefined,
            minLength: undefined,
            maxLength: undefined,
            regex: undefined,
            validate: undefined,
            enum: undefined,
            enumLabels: {},
            options: undefined,
            loadOptions: undefined,
            searchOptions: undefined,
            loadOptionsDependsOn: undefined,
            restrictToOptions: false,
            placeholder: undefined,
            password: false,
            confirmation: true,
            confirmationDisplayName: undefined,
            passwordStrength: true,
            autocomplete: undefined,
            ...data
        };
        this.validateChoices(metadata);
        const hasChoices: boolean = metadata.enum != undefined || metadata.options != undefined || metadata.loadOptions != undefined;
        if (metadata.searchOptions != undefined) {
            // the options it searches are the only ones, which another source would hide.
            if (hasChoices) {
                const name: string = this.getErrorName(metadata);
                throw new Error(`The field ${name} searches its options, so it has no options, loadOptions or enum.`);
            }
            return { ...metadata, restrictToOptions: true };
        }
        if (metadata.displayStyle === 'dropdown' && !hasChoices) {
            throw new Error(`The dropdown field ${this.getErrorName(metadata)} needs options, loadOptions, searchOptions or an enum.`);
        }
        return metadata;
    }

    /**
     * Describes a number property. A slider without a default starts at its min.
     * @param data - The label, and every other value that differs from its default.
     * @returns The decorator.
     * @throws {Error} When it is a slider without a min and a max that are numbers, or shows segmented or as cards without
     * an enum.
     */
    static number<T extends object>(data: NumberPropertyMetadataInput<T>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>(this.resolveNumber(data));
    }

    private static resolveNumber<T>(data: NumberPropertyMetadataInput<T>): NumberPropertyMetadata<T> {
        const metadata: NumberPropertyMetadata<T> = {
            ...this.resolveBase(data),
            type: 'number',
            displayStyle: 'line',
            format: 'number',
            min: undefined,
            max: undefined,
            step: undefined,
            formatValue: undefined,
            enum: undefined,
            enumLabels: {},
            options: undefined,
            loadOptions: undefined,
            loadOptionsDependsOn: undefined,
            placeholder: undefined,
            ...data
        };
        this.validateChoices(metadata);
        if (metadata.displayStyle !== 'slider') {
            return metadata;
        }
        // a slider has no end without them, and the browser would make one up. Its ends stay where they are.
        if (typeof metadata.min !== 'number' || typeof metadata.max !== 'number') {
            throw new Error(`The slider ${this.getErrorName(metadata)} needs a min and a max that are numbers.`);
        }
        if (typeof metadata.step === 'function') {
            throw new Error(`The slider ${this.getErrorName(metadata)} needs a step that is a number.`);
        }
        // a slider always shows a value, so a new entity sends the one it shows rather than nothing.
        return { ...metadata, default: metadata.default ?? metadata.min };
    }

    /**
     * Describes a boolean property. It is false by default.
     * @param data - The label, and every other value that differs from its default.
     * @returns The decorator.
     */
    static boolean<T extends object>(data: BooleanPropertyMetadataInput<T>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>(this.resolveBoolean(data));
    }

    private static resolveBoolean<T>(data: BooleanPropertyMetadataInput<T>): BooleanPropertyMetadata<T> {
        return {
            ...this.resolveBase(data),
            type: 'boolean',
            displayStyle: undefined,
            mustBeChecked: false,
            trueLabel: undefined,
            falseLabel: undefined,
            // a checkbox the user never touched is unchecked, so a new entity sends false rather than nothing.
            default: false,
            ...data
        };
    }

    /**
     * Describes a date property.
     * @param data - The label, and every other value that differs from its default.
     * @returns The decorator.
     */
    static date<T extends object>(data: DatePropertyMetadataInput<T>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>(this.resolveDate(data));
    }

    private static resolveDate<T>(data: DatePropertyMetadataInput<T>): DatePropertyMetadata<T> {
        return {
            ...this.resolveBase(data),
            type: 'date',
            displayStyle: 'date',
            after: undefined,
            before: undefined,
            filter: undefined,
            times: undefined,
            minTime: undefined,
            maxTime: undefined,
            ...data
        };
    }

    /**
     * Describes a date range property, like the stay of a booking: a DateRange from a start to an end, which on the
     * server is an object with these two dates. The field has an input for each, the end not before the start.
     * @param data - The label, and every other value that differs from its default.
     * @returns The decorator.
     */
    static dateRange<T extends object>(data: DateRangePropertyMetadataInput<T>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>(this.resolveDateRange(data));
    }

    private static resolveDateRange<T>(data: DateRangePropertyMetadataInput<T>): DateRangePropertyMetadata<T> {
        return {
            ...this.resolveBase(data),
            type: 'dateRange',
            displayStyle: 'date',
            after: undefined,
            before: undefined,
            filter: undefined,
            startBefore: undefined,
            endAfter: undefined,
            startLabel: undefined,
            endLabel: undefined,
            ...data
        };
    }

    /**
     * Describes a file property, like a receipt: a file the server keeps in a file store, which it answers as a
     * FileReference, and a File the user chose, which the service uploads in a multipart body, like zibri's
     * CrudController takes it. The field lists the file with a preview of an image, and checks its type and size.
     * @param data - The label, the mime types it takes, and every other value that differs from its default.
     * @returns The decorator.
     */
    static file<T extends object>(data: FilePropertyMetadataInput<T>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>({
            ...this.resolveBase(data),
            type: 'file',
            maxSize: undefined,
            ...data
        });
    }

    /**
     * Describes a property with a field of its own, a component that extends BaseEntityFieldDirective, loaded the first
     * time a form shows it: `component: async () => (await import('./color-field.component')).ColorFieldComponent`.
     * `data` is whatever else the component needs, which it reads from the metadata of its property.
     * @param data - The label, the component, and every other value that differs from its default.
     * @returns The decorator.
     */
    static custom<T extends object, V = unknown>(data: CustomPropertyMetadataInput<T, V>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>({ ...this.resolveBase(data), data: undefined, isEqual: undefined, ...data, type: 'custom' });
    }

    /**
     * Describes an object property, like the address of a customer, whose class has decorated properties of its own.
     * The form shows their fields inside a group with its label, the problems of the server at them by their path,
     * like 'address.city'. With displayStyle 'dropdown' it is a select of fixed objects instead. A new entity starts
     * with the defaults of the class, or of the property. An object that isn't required starts empty instead: its fields
     * are only required once one of them has a value, and an empty one is left out.
     * @param data - The label, the class, the options of a select, and every other value that differs from its default.
     * @returns The decorator.
     */
    static object<T extends object, O extends object>(data: ObjectPropertyMetadataInput<T, O>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>(this.resolveObject(data));
    }

    private static resolveObject<T, O extends object>(data: ObjectPropertyMetadataInput<T, O>): ObjectPropertyMetadata<T> {
        const base: BasePropertyMetadata<T, O> = this.resolveBase(data);
        if (data.displayStyle === 'dropdown') {
            return {
                ...base,
                omit: [],
                options: undefined,
                loadOptions: undefined,
                loadOptionsDependsOn: undefined,
                ...data,
                type: 'object'
            };
        }
        return {
            ...base,
            defaultWidths: [12, 12, 12],
            // the defaults would fill an object the user may leave empty, or one the form that creates the entity leaves out,
            // which would then be sent half filled. A default runs in the injection context of that form, whose injector the
            // defaults of the object run in as well.
            default: data.required === false || data.omitForCreate === true
                ? undefined
                : () => EntityUtilities.resolveDefaults(data.cls(), inject(Injector)),
            omit: [],
            ...data,
            type: 'object',
            displayStyle: 'inline',
            options: undefined,
            loadOptions: undefined,
            loadOptionsDependsOn: undefined
        };
    }

    /**
     * Describes an array property, like zibri's, by what its items are: strings and numbers show as chips, strings with
     * displayStyle 'textarea' as fields of several lines, dates and date ranges in a table with the inputs that add one,
     * objects in a table whose dialog has the fields of their class.
     * A new entity starts with an empty array, which is a value, so an array isn't required by default; a required one
     * needs an item.
     * @param data - The label, the items, and every other value that differs from its default.
     * @returns The decorator.
     */
    static array<T extends object, O extends object = object>(data: ArrayPropertyMetadataInput<T, O>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>(this.resolveArray(data));
    }

    private static resolveArray<T, O extends object>(data: ArrayPropertyMetadataInput<T, O>): ArrayPropertyMetadata<T> {
        return {
            ...this.resolveBase(data),
            required: false,
            // a table of items needs the width of the form.
            defaultWidths: this.isChips(data.items) ? [6, 6, 12] : [12, 12, 12],
            default: () => [],
            allowDuplicates: false,
            minItems: undefined,
            maxItems: undefined,
            summary: undefined,
            ...data,
            type: 'array',
            items: this.resolveItems(data.items, data.displayName)
        };
    }

    /**
     * Describes a property whose value is one of several named shapes, each what a property of its kind takes, like the
     * settings of a transport, which are those of S3 or of SFTP. With `shape` the entity says which one the value is,
     * like `shape: transport => transport.kind`, and the form shows the field of that shape. Without it the value is
     * zibri's `{ shape, value }`, and the form shows a select of the shape before the field of the value. A shape takes
     * the label, the description, required, readonly and the widths of the property, unless it sets them itself. When the
     * shape changes, the value starts with the default of the new shape, or with the value it had while the form showed
     * that shape before.
     * @param data - The label, the shapes, and every other value that differs from its default.
     * @returns The decorator.
     */
    static oneOf<T extends object>(data: OneOfPropertyMetadataInput<T>): EntityPropertyDecorator<T> {
        const inherited: Partial<Pick<BasePropertyMetadataInput<T, unknown>, InheritedKey>> = {};
        for (const key of INHERITED_KEYS) {
            if (data[key] !== undefined) {
                Reflect.set(inherited, key, data[key]);
            }
        }
        // next to the select of the shape, the field is named by the shape it shows.
        const shapes: Record<string, OneOfShapeMetadata<T>> = this.resolveShapes(data.shapes, name => ({
            ...inherited,
            displayName: (data.shape == undefined ? data.shapeLabels?.[name] : undefined) ?? data.displayName
        }));
        return this.resolveDecorator<T>({
            ...this.resolveBase(data),
            shape: undefined,
            shapeDisplayName: undefined,
            shapeLabels: {},
            ...data,
            type: 'oneOf',
            shapes
        });
    }

    // each shape starts with what its base is by its name.
    private static resolveShapes<T>(
        shapes: Record<string, OneOfShapeMetadataInput<T>>,
        base: (name: string) => ShapeBase<T>
    ): Record<string, OneOfShapeMetadata<T>> {
        return Object.fromEntries(Object.entries(shapes).map(([name, shape]) => [name, this.resolveShape(base(name), shape)]));
    }

    // a shape keeps the defaults of its kind for what its base doesn't set either, like the widths of an object.
    private static resolveShape<T>(base: ShapeBase<T>, shape: OneOfShapeMetadataInput<T>): OneOfShapeMetadata<T> {
        switch (shape.type) {
            case 'string': {
                return this.resolveString({ ...base, ...shape });
            }
            case 'number': {
                return this.resolveNumber({ ...base, ...shape });
            }
            case 'boolean': {
                return this.resolveBoolean({ ...base, ...shape });
            }
            case 'date': {
                return this.resolveDate({ ...base, ...shape });
            }
            case 'dateRange': {
                return this.resolveDateRange({ ...base, ...shape });
            }
            case 'object': {
                return this.resolveObject({ ...base, ...shape });
            }
            case 'array': {
                return this.resolveArray({ ...base, ...shape });
            }
        }
    }

    /**
     * Describes a relation to the one entity this entity points to, among many that can point to it, like the team of
     * a task. The form picks it, and keeps its id in the joinColumn.
     * @param data - The label, the other entity, its service, and every other value that differs from its default.
     * @returns The decorator.
     */
    static manyToOne<T extends object, R extends object>(data: ToOnePropertyMetadataInput<T, R>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>({ ...this.resolveBase(data), filter: undefined, details: [], ...data, type: 'manyToOne' });
    }

    /**
     * Describes a relation to the one entity this entity belongs to, which keeps its id, like the user of a profile.
     * The form picks it, and keeps its id in the joinColumn.
     * @param data - The label, the other entity, its service, and every other value that differs from its default.
     * @returns The decorator.
     */
    static belongsToOne<T extends object, R extends object>(data: ToOnePropertyMetadataInput<T, R>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>({ ...this.resolveBase(data), filter: undefined, details: [], ...data, type: 'belongsToOne' });
    }

    /**
     * Describes a relation to the many entities that point to this one through their manyToOne, like the tasks of a
     * project. The form of an existing entity shows them in a table, which creates, edits and deletes them. It is
     * never required, and never sent with the entity.
     * @param data - The label, the other entities, their service and columns, and every other value that differs from
     * its default.
     * @returns The decorator.
     */
    static oneToMany<T extends object, R extends object>(data: OneToManyPropertyMetadataInput<T, R>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>({
            ...this.resolveBase(data),
            required: false,
            defaultWidths: [12, 12, 12],
            canCreate: true,
            canUpdate: true,
            canDelete: true,
            ...data,
            // the field shows the other entities as objects, as the metadata of a property names no class of another
            // entity, and its table hands an action only the entities the service of the relation answered, which are R
            actions: (data.actions ?? ((): EntityAction<R>[] => [])) as () => EntityAction<object>[],
            // a column of its own text is handed only the entities the service of the relation answered, for that reason
            columns: data.columns as ResolvedRelationColumn[],
            type: 'oneToMany'
        });
    }

    /**
     * Describes a relation to many entities through a join table, like the tags of an article: the form chooses them
     * from the ones the service of the other entity finds by their label, and the service sends them as a list of their
     * ids, `[{ id }]`, which replaces the ones the join table holds. A new entity starts without any, so it isn't
     * required by default.
     * @param data - The label, the other entities, their service and label, and every other value that differs from its
     * default.
     * @returns The decorator.
     */
    static manyToMany<T extends object, R extends object>(data: ManyToManyPropertyMetadataInput<T, R>): EntityPropertyDecorator<T> {
        return this.resolveDecorator<T>({
            ...this.resolveBase<T, object[]>(data),
            required: false,
            default: () => [],
            ...data,
            type: 'manyToMany'
        });
    }

    private static resolveBase<T, V>(data: BasePropertyMetadataInput<T, V>): BasePropertyMetadata<T, V> {
        return {
            description: undefined,
            required: true,
            display: true,
            readonly: false,
            locked: false,
            omitForCreate: false,
            omitForUpdate: false,
            defaultWidths: [6, 6, 12],
            position: {},
            default: undefined,
            change: undefined,
            ...data
        };
    }

    private static resolveItems<T, O extends object>(items: ArrayItemMetadataInput<T, O>, displayName: PropertyText): ArrayItemMetadata<T> {
        switch (items.type) {
            case 'string': {
                this.validateStringItems(items);
                return {
                    displayStyle: 'chips',
                    enum: undefined,
                    enumLabels: {},
                    options: undefined,
                    loadOptions: undefined,
                    loadOptionsDependsOn: undefined,
                    restrictToOptions: false,
                    searchable: false,
                    minLength: undefined,
                    maxLength: undefined,
                    regex: undefined,
                    ...items
                };
            }
            case 'number': {
                return { enum: undefined, enumLabels: {}, format: 'number', min: undefined, max: undefined, searchable: false, ...items };
            }
            case 'date':
            case 'dateRange': {
                return { displayStyle: 'date', after: undefined, before: undefined, filter: undefined, ...items };
            }
            case 'object': {
                return {
                    displayStyle: 'table',
                    divided: false,
                    columns: undefined,
                    addLabel: undefined,
                    addTitle: undefined,
                    editTitle: undefined,
                    ...items
                };
            }
            // the field of the value is named by the shape it shows, like next to the select of a oneOf property.
            case 'oneOf': {
                return {
                    shapeDisplayName: undefined,
                    shapeLabels: {},
                    addLabel: undefined,
                    addTitle: undefined,
                    editTitle: undefined,
                    ...items,
                    shapes: this.resolveShapes(items.shapes, name => ({ displayName: items.shapeLabels?.[name] ?? displayName }))
                };
            }
        }
    }

    private static isChips<T, O extends object>(items: ArrayItemMetadataInput<T, O>): boolean {
        return items.type === 'number' || (items.type === 'string' && items.displayStyle !== 'textarea');
    }

    // fields of several lines are typed in, they have no list to choose from.
    private static validateStringItems<T>(items: StringArrayItemMetadataInput<T>): void {
        if (items.displayStyle !== 'textarea') {
            return;
        }
        const choices: Record<string, boolean> = {
            enum: items.enum != undefined,
            options: items.options != undefined,
            loadOptions: items.loadOptions != undefined,
            restrictToOptions: items.restrictToOptions === true
        };
        const set: string[] = Object.keys(choices).filter(key => choices[key]);
        if (set.length > 0) {
            throw new Error(`Items with displayStyle 'textarea' are typed in and take no ${set.join(', ')}.`);
        }
    }

    // segments and cards show the members of an enum, without one they would have nothing to choose from.
    private static validateChoices<T>(metadata: StringPropertyMetadata<T> | NumberPropertyMetadata<T>): void {
        if ((metadata.displayStyle === 'segmented' || metadata.displayStyle === 'cards') && metadata.enum == undefined) {
            throw new Error(`The ${metadata.displayStyle} field ${this.getErrorName(metadata)} needs an enum.`);
        }
    }

    // a label resolved by a function needs the injection context of a form, which a decorator doesn't run in.
    private static getErrorName<T>(metadata: BasePropertyMetadata<T, unknown>): string {
        return typeof metadata.displayName === 'string' ? `"${metadata.displayName}"` : 'with a displayName function';
    }

    private static resolveDecorator<T extends object>(metadata: PropertyMetadata<T>): EntityPropertyDecorator<T> {
        return (prototype, key) => PropertyRegistryUtilities.register(prototype, key, metadata);
    }
}