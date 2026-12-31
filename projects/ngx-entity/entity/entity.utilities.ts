import { Injector, runInInjectionContext } from '@angular/core';
import { EntityFormMode, EntityProblem } from '@service-soft/entity-form-definitions';

import { ArrayItemMetadata, ArrayPropertyMetadata, RowsArrayPropertyMetadata } from './array-property-metadata.model';
import { BasePropertyMetadata } from './base-property-metadata.model';
import { EntityActionConfirmInput } from './entity-action-confirm-input.type';
import { EntityActionLabel } from './entity-action-label.type';
import { EntityActionConfirm } from './entity-action.model';
import { EntityClass } from './entity-class.type';
import { EntityCondition } from './entity-condition.type';
import { EntityProperty } from './entity-property.model';
import { EnumLabels } from './enum-labels.type';
import { EnumMember } from './enum-member.model';
import { NumberBound } from './number-property-metadata.model';
import { OneOfArrayItemMetadata } from './one-of-array-item-metadata.model';
import { OneOfShapeMetadata, OneOfShapes } from './one-of-property-metadata.model';
import { PropertyDescription } from './property-description.type';
import { PropertyMetadata } from './property-metadata.type';
import { PropertyRegistryUtilities } from './property-registry.utilities';
import { PropertyText } from './property-text.type';
import { ResolvedOneOfShape } from './resolved-one-of-shape.model';
import { StringOption } from './string-property-metadata.model';
import { ToOnePropertyMetadata } from './to-one-property-metadata.model';

// the kinds of properties a oneOf can be one of.
const SHAPE_TYPES: Set<PropertyMetadata<unknown>['type']> = new Set(
    ['string', 'number', 'boolean', 'date', 'dateRange', 'object', 'array']
);

/**
 * Reads what the decorators of an entity class say, and works with its entities by it.
 */
export abstract class EntityUtilities {
    /**
     * Resolves the properties of an entity class, those of the classes it extends first, in the order they are declared.
     * @param entity - The class.
     * @returns The properties.
     */
    static resolveProperties<T>(entity: EntityClass<T>): EntityProperty<T>[] {
        return PropertyRegistryUtilities.resolveProperties(entity);
    }

    /**
     * Finds a property of an entity class.
     * @param entity - The class.
     * @param key - The name of the property.
     * @returns The property, or undefined when the class has no decorated property of that name.
     */
    static findProperty<T>(entity: EntityClass<T>, key: string): EntityProperty<T> | undefined {
        return this.resolveProperties(entity).find(property => property.key === key);
    }

    /**
     * Resolves a condition of a property for an entity: the boolean, or what its function resolves in the injection
     * context of the injector.
     * @param condition - The condition, a boolean or a function of the entity.
     * @param entity - The values of the entity, any of which may be missing.
     * @param injector - The injector of the form or table that shows it, which a function that injects needs.
     * @param parent - The values of the entity an array is in, for a property of one of its objects that show as rows.
     * @param mode - Whether a form creates the entity or edits it, left out where there is no form.
     * @returns Whether it applies.
     */
    static resolveCondition<T>(
        condition: EntityCondition<T>,
        entity: Partial<T>,
        injector: Injector,
        parent?: object,
        mode?: EntityFormMode
    ): boolean {
        return typeof condition === 'boolean' ? condition : runInInjectionContext(injector, () => condition(entity, parent, mode));
    }

    /**
     * Resolves the text of an action for an entity: the text, or what its function resolves in the injection context
     * of the injector.
     * @param label - The text, or a function of the entity.
     * @param entity - The entity the action is done with.
     * @param injector - The injector of the view that shows the action, which a function that injects needs.
     * @returns The text.
     */
    static resolveActionLabel<T>(label: EntityActionLabel<T>, entity: T, injector: Injector): string {
        return typeof label === 'string' ? label : runInInjectionContext(injector, () => label(entity));
    }

    /**
     * Resolves the question before an action for an entity: the question, or what its function resolves in the
     * injection context of the injector.
     * @param confirm - The question, or a function of the entity.
     * @param entity - The entity the action is done with.
     * @param injector - The injector of the view that runs the action, which a function that injects needs.
     * @returns The question, undefined when there is none to ask.
     */
    static resolveActionConfirm<T>(
        confirm: EntityActionConfirmInput<T> | undefined,
        entity: T,
        injector: Injector
    ): EntityActionConfirm | undefined {
        return typeof confirm === 'function' ? runInInjectionContext(injector, () => confirm(entity)) : confirm;
    }

    /**
     * Resolves a text of a property, like its label: the text, or what its function resolves in the injection context
     * of the injector.
     * @param text - The text, or the function that resolves it.
     * @param injector - The injector of the form or table that shows it.
     * @returns The text.
     */
    static resolveText(text: PropertyText, injector: Injector): string {
        return typeof text === 'string' ? text : runInInjectionContext(injector, text);
    }

    /**
     * Resolves the hint below the field of a property for the values of its form.
     * @param description - The hint, or a function of the values that resolves it.
     * @param entity - The values of the form.
     * @param injector - The injector of the form, which a function that injects needs.
     * @param parent - The values of the entity an array is in, for a property of one of its objects that show as rows.
     * @returns The hint.
     */
    static resolveDescription<T>(description: PropertyDescription<T>, entity: Partial<T>, injector: Injector, parent?: object): string {
        return typeof description === 'string' ? description : runInInjectionContext(injector, () => description(entity, parent));
    }

    /**
     * Resolves the fewest items an array needs: its minItems, and one for an array that is required.
     * @param metadata - What the array says about itself.
     * @param entity - The values of the entity, which a condition of required and a function of minItems get.
     * @param injector - The injector of the form, which a function that injects needs.
     * @param parent - The values of the entity an array is in, for a property of one of its objects that show as rows.
     * @returns The number.
     */
    static resolveMinItems<T>(metadata: ArrayPropertyMetadata<T>, entity: Partial<T>, injector: Injector, parent?: object): number {
        const minItems: number | undefined = this.resolveNumberBound(metadata.minItems, entity, injector, parent);
        return Math.max(minItems ?? 0, this.resolveCondition(metadata.required, entity, injector, parent) ? 1 : 0);
    }

    /**
     * Resolves a bound that is a number or a function of the entity, like the max of a number or the maxItems of an array,
     * running the function in the injection context of the injector.
     * @param bound - The bound, or undefined for none.
     * @param entity - The values of the form.
     * @param injector - The injector of the form, which a function that injects needs.
     * @param parent - The values of the entity an array is in, for a property of one of its objects that show as rows.
     * @returns The number, or undefined for no bound.
     */
    static resolveNumberBound<T>(
        bound: NumberBound<T> | undefined,
        entity: Partial<T>,
        injector: Injector,
        parent?: object
    ): number | undefined {
        return typeof bound === 'function' ? runInInjectionContext(injector, () => bound(entity, parent)) : bound;
    }

    /**
     * Whether an array shows its objects as rows of their fields, which the form lays out, like an inline object.
     * @param metadata - What the property says about itself.
     * @returns True for an array of objects with displayStyle 'rows'.
     */
    static isRowsArray<T>(metadata: PropertyMetadata<T>): metadata is RowsArrayPropertyMetadata<T> {
        return metadata.type === 'array' && metadata.items.type === 'object' && metadata.items.displayStyle === 'rows';
    }

    /**
     * Resolves a new entity with the default of every property that has one. A default that is a function runs in the
     * injection context of the injector.
     * @param entity - The class.
     * @param injector - The injector of the form that creates the entity, which a default that injects needs.
     * @returns The values of the new entity.
     */
    // a oneOf whose entity picks its shape, and that has no default of its own, starts with the one of the shape the
    // other defaults pick, so they are resolved first.
    static resolveDefaults<T extends object>(entity: EntityClass<T>, injector: Injector): Partial<T> {
        const defaults: Partial<T> = {};
        const properties: EntityProperty<T>[] = this.resolveProperties(entity);
        for (const property of properties) {
            const value: unknown = this.resolveDefaultValue(property.metadata, injector);
            if (value !== undefined) {
                Reflect.set(defaults, property.key, value);
            }
        }
        for (const { key, metadata } of properties) {
            if (metadata.type !== 'oneOf' || metadata.shape == undefined || Reflect.get(defaults, key) !== undefined) {
                continue;
            }
            const shape: ResolvedOneOfShape<T> | undefined = this.resolveOneOfShape(metadata, undefined, defaults);
            const value: unknown = shape == undefined ? undefined : this.resolveDefaultValue(shape.metadata, injector);
            if (value !== undefined) {
                Reflect.set(defaults, key, value);
            }
        }
        this.addFewestRows(properties, defaults, injector);
        return defaults;
    }

    // rows are typed into where they are, so the fewest an array needs are there to fill in from the start.
    private static addFewestRows<T extends object>(properties: EntityProperty<T>[], defaults: Partial<T>, injector: Injector): void {
        for (const { key, metadata } of properties) {
            if (!this.isRowsArray(metadata)) {
                continue;
            }
            const value: unknown = Reflect.get(defaults, key);
            const items: unknown[] = Array.isArray(value) ? value : [];
            const missing: number = this.resolveMinItems(metadata, defaults, injector) - items.length;
            const cls: EntityClass<object> = metadata.items.cls();
            if (missing > 0) {
                Reflect.set(defaults, key, [...items, ...Array.from({ length: missing }, () => this.resolveDefaults(cls, injector))]);
            }
        }
    }

    /**
     * Validates an entity by the rules of its class, the `validate` of the callbacks of its definition, which its
     * properties can't say on their own. Give it an entity whose properties are all valid.
     * @param entity - The class.
     * @param value - The entity.
     * @param injector - The injector of the form, which a rule that injects needs, like one with the texts of the app.
     * @returns What the rules find wrong with it, or nothing.
     */
    static validateEntity<T>(entity: EntityClass<T>, value: T, injector: Injector): EntityProblem<T>[] {
        return runInInjectionContext(injector, () => PropertyRegistryUtilities.resolveRules(entity).flatMap(rule => rule(value)));
    }

    /**
     * Resolves the value a property starts with: its default, or what its function creates, in the injection context
     * of the injector.
     * @param metadata - What the property says about itself.
     * @param injector - The injector of the form, which a default that injects needs.
     * @returns The value, undefined when it has none.
     */
    static resolveDefaultValue<T>(metadata: PropertyMetadata<T>, injector: Injector): unknown {
        return runInInjectionContext(injector, () => this.resolveDefault(metadata.default));
    }

    /**
     * Resolves a class for the items of an array of oneOf items, zibri's `{ shape, value }`, which a form edits them
     * with: `shape`, a select of the shapes, and `value`, the field of the value as the shape it picks. Each call makes
     * a class of its own, as a class holds the metadata of its properties. The callbacks of a shape get the item.
     * @param items - What the items say about themselves.
     * @param shapeDisplayName - The label of the select, while the items have no shapeDisplayName.
     * @param valueDisplayName - The label of the value, which its column shows. Its field shows the one of its shape.
     * @returns The class.
     */
    static resolveOneOfItemClass(items: OneOfArrayItemMetadata, shapeDisplayName: string, valueDisplayName: string): EntityClass<object> {
        /**
         * An item of the array, with the metadata of its shape and value.
         */
        class OneOfItem {}
        PropertyRegistryUtilities.register<object>(OneOfItem.prototype, 'shape', {
            ...this.resolveItemBase<string>(items.shapeDisplayName ?? shapeDisplayName),
            type: 'string',
            displayStyle: 'dropdown',
            format: undefined,
            minLength: undefined,
            maxLength: undefined,
            regex: undefined,
            validate: undefined,
            enum: Object.fromEntries(Object.keys(items.shapes).map(name => [name, name])),
            enumLabels: items.shapeLabels,
            options: undefined,
            loadOptions: undefined,
            searchOptions: undefined,
            loadOptionsDependsOn: undefined,
            restrictToOptions: true,
            placeholder: undefined,
            password: false,
            confirmation: false,
            confirmationDisplayName: undefined,
            passwordStrength: false,
            autocomplete: undefined
        });
        PropertyRegistryUtilities.register<object>(OneOfItem.prototype, 'value', {
            ...this.resolveItemBase<unknown>(valueDisplayName),
            type: 'oneOf',
            shape: item => {
                const shape: unknown = Reflect.get(item, 'shape');
                return typeof shape === 'string' ? shape : undefined;
            },
            shapes: items.shapes,
            shapeDisplayName: undefined,
            shapeLabels: {}
        });
        return OneOfItem;
    }

    // what the properties of the class of oneOf items share: required, and every other value its default.
    private static resolveItemBase<V>(displayName: string): BasePropertyMetadata<object, V> {
        return {
            displayName,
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
            change: undefined
        };
    }

    /**
     * Resolves the shape a value of a oneOf property, or an item of an array of them, is, with the value as that shape:
     * the one the entity picks with `shape`, else the one zibri's `{ shape, value }` names.
     * @param metadata - What the property, or the items, say about themselves.
     * @param value - The value of the property, or the item.
     * @param entity - The values of the entity, or of the object the property is in.
     * @returns The shape, undefined while the value is none of them.
     */
    static resolveOneOfShape<T>(metadata: OneOfShapes<T>, value: unknown, entity: Partial<T>): ResolvedOneOfShape<T> | undefined {
        const wrapped: object = typeof value === 'object' && value != undefined ? value : {};
        const name: unknown = metadata.shape == undefined ? Reflect.get(wrapped, 'shape') : metadata.shape(entity);
        if (typeof name !== 'string' || !Object.hasOwn(metadata.shapes, name)) {
            return undefined;
        }
        return { name, metadata: metadata.shapes[name], value: metadata.shape == undefined ? Reflect.get(wrapped, 'value') : value };
    }

    /**
     * Resolves the values of an entity that differ from the ones it had, like for a PATCH that only sends those.
     * Only the decorated properties count, by isEqual, or by the isEqual of a custom property. A changed object or array
     * is sent whole, and a value the user cleared is null.
     * @param entity - The class.
     * @param original - The entity as it was.
     * @param current - The entity as it is now.
     * @returns The changed values, empty when nothing changed.
     */
    static resolveChanges<T extends object>(entity: EntityClass<T>, original: Partial<T>, current: Partial<T>): Partial<T> {
        const changes: Partial<T> = {};
        for (const { key, metadata } of this.resolveWritableProperties(entity)) {
            const value: unknown = Reflect.get(current, key);
            const isEqual: (a: unknown, b: unknown) => boolean = metadata.type === 'custom' && metadata.isEqual != undefined
                ? metadata.isEqual
                : (a, b) => this.isEqual(a, b);
            if (!isEqual(Reflect.get(original, key), value)) {
                // a field the user emptied holds nothing, which json leaves out, so the server would keep its value
                // eslint-disable-next-line unicorn/no-null -- what removes the value on the server
                Reflect.set(changes, key, value ?? null);
            }
        }
        return changes;
    }

    /**
     * Resolves the values of an entity that are sent to the server, like for a POST: the ones of the decorated
     * properties that aren't relations. Zibri takes none, it takes the joinColumn of a relation instead.
     * @param entity - The class.
     * @param values - The values.
     * @returns The values that are sent.
     */
    static resolveWritableValues<T extends object>(entity: EntityClass<T>, values: Partial<T>): Partial<T> {
        const writable: Partial<T> = {};
        for (const { key } of this.resolveWritableProperties(entity)) {
            if (Reflect.has(values, key)) {
                Reflect.set(writable, key, Reflect.get(values, key));
            }
        }
        return writable;
    }

    /**
     * Gets the key of the value of a property in a form: the joinColumn of a relation to one entity, which keeps its
     * id, else the key of the property.
     * @param property - The property.
     * @returns The key.
     */
    static getValueKey<T>(property: EntityProperty<T>): string {
        return this.isToOneRelation(property.metadata) ? property.metadata.joinColumn : property.key;
    }

    /**
     * Gets a value of an entity by its path, like 'address.city' for a property of an object property.
     * @param values - The values of the entity.
     * @param path - The keys, separated by dots.
     * @returns The value, or undefined when a part of the path is missing.
     */
    static getValueAtPath(values: object, path: string): unknown {
        let value: unknown = values;
        for (const key of path.split('.')) {
            if (typeof value !== 'object' || value == undefined) {
                return undefined;
            }
            value = Reflect.get(value, key);
        }
        return value;
    }

    /**
     * Resolves a copy of the values of an entity with one value changed by its path, like 'address.city', copying the
     * objects on the way and creating the missing ones. An array on the way stays one, like the objects of an array that
     * show as rows: 'lines.0.debit'.
     * @param values - The values of the entity, which stay as they are.
     * @param path - The keys, separated by dots.
     * @param value - The new value.
     * @returns The changed copy.
     */
    static resolveWithValueAtPath<T extends object>(values: T, path: string, value: unknown): T {
        const [key, ...rest] = path.split('.');
        // Object.assign keeps an array an array, where a spread made it an object of its indexes.
        const result: T = Array.isArray(values) ? Object.assign([], values) : { ...values };
        if (key == undefined) {
            return result;
        }
        if (rest.length === 0) {
            Reflect.set(result, key, value);
            return result;
        }
        const nested: unknown = Reflect.get(values, key);
        const parent: object = typeof nested === 'object' && nested != undefined ? nested : {};
        Reflect.set(result, key, this.resolveWithValueAtPath(parent, rest.join('.'), value));
        return result;
    }

    /**
     * Whether two values are the same: null and undefined both as no value, dates by their time, arrays by their items
     * and plain objects by their values, in any order of their keys, everything else by identity.
     * @param a - The one value.
     * @param b - The other value.
     * @returns True when they are equal.
     */
    static isEqual(a: unknown, b: unknown): boolean {
        // a server has null for a missing value, where a field the user emptied again holds nothing
        if (a == undefined && b == undefined) {
            return true;
        }
        if (a instanceof Date && b instanceof Date) {
            return a.getTime() === b.getTime();
        }
        if (Array.isArray(a) && Array.isArray(b)) {
            return a.length === b.length && a.every((item: unknown, index) => this.isEqual(item, b[index]));
        }
        if (this.isPlainObject(a) && this.isPlainObject(b)) {
            const keys: Set<string> = new Set([...Object.keys(a), ...Object.keys(b)]);
            return [...keys].every(key => this.isEqual(Reflect.get(a, key), Reflect.get(b, key)));
        }
        return a === b;
    }

    /**
     * Whether an item is in an array more than once, by isEqual.
     * @param items - The items.
     * @returns True when one is.
     */
    static hasDuplicates(items: unknown[]): boolean {
        return items.some((item, index) => items.findIndex(other => this.isEqual(other, item)) !== index);
    }

    /**
     * Whether a value holds nothing the user entered: undefined, null, an empty text, false, an empty array, or a plain
     * object whose values are all empty, like an address none of whose fields was filled in.
     * @param value - The value.
     * @returns True when it is empty.
     */
    // false is what a checkbox the user unchecked again holds, which is no more entered than one never touched.
    static isEmpty(value: unknown): boolean {
        if (value == undefined || value === '' || value === false) {
            return true;
        }
        const children: unknown[] | undefined = this.isPlainObject(value) ? Object.values(value) : undefined;
        return Array.isArray(value) ? value.length === 0 : children?.every(child => this.isEmpty(child)) ?? false;
    }

    /**
     * Resolves a copy of the values of an entity without the inline objects that aren't required and are empty, also
     * inside other objects, so they are sent as missing rather than as an object without its required values.
     * @param entity - The class.
     * @param values - The values.
     * @param injector - The injector of the form, which a condition of required that injects needs.
     * @returns The copy.
     */
    static resolveWithoutEmptyObjects<T extends object>(entity: EntityClass<T>, values: Partial<T>, injector: Injector): Partial<T> {
        const result: Partial<T> = { ...values };
        for (const { key, metadata } of this.resolveProperties(entity)) {
            const value: unknown = Reflect.get(values, key);
            if (metadata.type !== 'object' || metadata.displayStyle !== 'inline' || typeof value !== 'object' || value == undefined) {
                continue;
            }
            if (!this.resolveCondition(metadata.required, values, injector) && this.isEmpty(value)) {
                Reflect.deleteProperty(result, key);
            }
            else {
                Reflect.set(result, key, this.resolveWithoutEmptyObjects(metadata.cls(), value, injector));
            }
        }
        return result;
    }

    /**
     * Whether a property is a relation to one other entity, which keeps the id of it in a joinColumn.
     * @param metadata - What the property says about itself.
     * @returns True for a manyToOne or belongsToOne.
     */
    static isToOneRelation<T>(metadata: PropertyMetadata<T>): metadata is ToOnePropertyMetadata<T> {
        return metadata.type === 'manyToOne' || metadata.type === 'belongsToOne';
    }

    /**
     * Resolves the text that names the other entity of a relation: the value of its label property.
     * @param metadata - What the relation says about itself.
     * @param related - The other entity.
     * @returns The text, empty when its label is no text or number.
     */
    static resolveRelationLabel<T>(metadata: Pick<ToOnePropertyMetadata<T>, 'label'>, related: object): string {
        const label: unknown = Reflect.get(related, metadata.label);
        return typeof label === 'string' || typeof label === 'number' ? String(label) : '';
    }

    /**
     * Resolves an entity from its json, like the answer of a server: json has no dates, so the date properties hold
     * strings, which become dates, also in the entities of its relations, its objects and the items of its arrays. A
     * password is left out.
     * @param entity - The class.
     * @param json - The entity as json gives it.
     * @returns A copy with the dates, without passwords.
     */
    static resolveFromJson<T extends object>(entity: EntityClass<T>, json: T): T {
        const result: T = { ...json };
        for (const { key, metadata } of this.resolveProperties(entity)) {
            const value: unknown = Reflect.get(json, key);
            // a server that sends a password sends its hash, which no form or table should show or send back.
            if (metadata.type === 'string' && metadata.password) {
                Reflect.deleteProperty(result, key);
            }
            else if (this.isToOneRelation(metadata) && typeof value === 'object' && value != undefined) {
                Reflect.set(result, key, this.resolveFromJson(metadata.target(), value));
            }
            else if ((metadata.type === 'oneToMany' || metadata.type === 'manyToMany') && Array.isArray(value)) {
                Reflect.set(result, key, value.map((item: unknown) => this.resolveRelatedFromJson(metadata.target(), item)));
            }
            else if (metadata.type === 'oneOf' && value != undefined) {
                Reflect.set(result, key, this.resolveOneOfFromJson(metadata, value, json));
            }
            else if (value != undefined && this.isShape(metadata)) {
                Reflect.set(result, key, this.resolveShapeFromJson(metadata, value));
            }
        }
        return result;
    }

    /**
     * Resolves the options of a string property, each with its label: a plain string is its own.
     * @param options - The options, as the property or its loader gives them.
     * @returns The options with their labels, in order.
     */
    static resolveStringOptions(options: (string | StringOption)[]): StringOption[] {
        return options.map(option => typeof option === 'string' ? { label: option, value: option } : option);
    }

    /**
     * Resolves the members of an enum, with the text that names each: its label, else the value of a string enum and
     * the name of the member of a number enum.
     * @param values - The enum.
     * @param labels - The labels of the members, by their values as strings.
     * @returns Its members, in order.
     */
    // a number enum maps its values back to the names of its members as well, which are no members.
    static resolveEnumMembers(values: Record<string, string | number>, labels: EnumLabels = {}): EnumMember[] {
        const entries: [string, string | number][] = Object.entries(values);
        const numbers: [string, string | number][] = entries.filter(([, value]) => typeof value === 'number');
        return numbers.length > 0
            ? numbers.map(([name, value]) => ({ label: labels[String(value)] ?? name, value }))
            : entries.map(([, value]) => ({ label: labels[String(value)] ?? String(value), value }));
    }

    /**
     * Resolves values with each relation to many entities through a join table as the list of their ids, `[{ id }]`,
     * which zibri's repository writes the join table from.
     * @param entity - The class.
     * @param values - The values.
     * @returns A copy, with the ids of the related entities.
     */
    static resolveWithRelationIds<T extends object>(entity: EntityClass<T>, values: Partial<T>): Partial<T> {
        const result: Partial<T> = { ...values };
        for (const { key, metadata } of this.resolveProperties(entity)) {
            const related: unknown = Reflect.get(values, key);
            if (metadata.type === 'manyToMany' && Array.isArray(related)) {
                // zibri reads the id of each item, whatever else it holds
                Reflect.set(result, key, related.map((item: unknown) => {
                    const id: unknown = typeof item === 'object' && item != undefined ? Reflect.get(item, 'id') : item;
                    return { id };
                }));
            }
        }
        return result;
    }

    // relations to one entity and the ones pointing to it are read, never written: zibri answers a body that carries one
    // with a 400, and takes the joinColumn instead. A relation through a join table is written as its ids.
    private static resolveWritableProperties<T>(entity: EntityClass<T>): EntityProperty<T>[] {
        return this.resolveProperties(entity).filter(({ metadata }) => {
            return !this.isToOneRelation(metadata) && metadata.type !== 'oneToMany';
        });
    }

    // the dates of an item, also those of a range and inside an object.
    private static resolveItemFromJson<T>(items: ArrayItemMetadata<T>, item: unknown): unknown {
        switch (items.type) {
            case 'date': {
                return typeof item === 'string' ? new Date(item) : item;
            }
            case 'dateRange': {
                return this.resolveRangeFromJson(item);
            }
            case 'object': {
                return this.resolveRelatedFromJson(items.cls(), item);
            }
            case 'oneOf': {
                return this.resolveOneOfFromJson(items, item, {});
            }
            case 'string':
            case 'number': {
                return item;
            }
        }
    }

    // the value as the shape it is, and zibri's { shape, value } around it again.
    private static resolveOneOfFromJson<T>(metadata: OneOfShapes<T>, value: unknown, entity: Partial<T>): unknown {
        const shape: ResolvedOneOfShape<T> | undefined = this.resolveOneOfShape(metadata, value, entity);
        if (shape == undefined) {
            return value;
        }
        const converted: unknown = this.resolveShapeFromJson(shape.metadata, shape.value);
        return metadata.shape == undefined ? { shape: shape.name, value: converted } : converted;
    }

    // the kinds of properties a oneOf can be one of, whose values json has the same way.
    private static isShape<T>(metadata: PropertyMetadata<T>): metadata is OneOfShapeMetadata<T> {
        return SHAPE_TYPES.has(metadata.type);
    }

    // a date and the dates of a range as strings, an object and the items of an array with the dates of their own.
    private static resolveShapeFromJson<T>(metadata: OneOfShapeMetadata<T>, value: unknown): unknown {
        switch (metadata.type) {
            case 'date': {
                return typeof value === 'string' ? new Date(value) : value;
            }
            case 'dateRange': {
                return this.resolveRangeFromJson(value);
            }
            case 'object': {
                return this.resolveRelatedFromJson(metadata.cls(), value);
            }
            case 'array': {
                return Array.isArray(value) ? value.map((item: unknown) => this.resolveItemFromJson(metadata.items, item)) : value;
            }
            case 'string':
            case 'number':
            case 'boolean': {
                return value;
            }
        }
    }

    // the start and the end of a range, which json has as strings.
    private static resolveRangeFromJson(range: unknown): unknown {
        if (typeof range !== 'object' || range == undefined) {
            return range;
        }
        const start: unknown = Reflect.get(range, 'start');
        const end: unknown = Reflect.get(range, 'end');
        return {
            ...range,
            start: typeof start === 'string' ? new Date(start) : start,
            end: typeof end === 'string' ? new Date(end) : end
        };
    }

    // an item of a json array is unknown, and only an object is an entity.
    private static resolveRelatedFromJson(entity: EntityClass<object>, item: unknown): unknown {
        return typeof item === 'object' && item != undefined ? this.resolveFromJson(entity, item) : item;
    }

    // by the defaults the kinds of properties have, so a function is always one that creates the value.
    private static resolveDefault(value: PropertyMetadata<unknown>['default']): unknown {
        // a custom property may hold any value, so its default is narrowed to a Function, not to what creates it.
        return typeof value === 'function' ? Reflect.apply(value, undefined, []) : value;
    }

    // dates, arrays and class instances aren't compared by their keys.
    private static isPlainObject(value: unknown): value is object {
        return typeof value === 'object' && value != undefined && Object.getPrototypeOf(value) === Object.prototype;
    }
}