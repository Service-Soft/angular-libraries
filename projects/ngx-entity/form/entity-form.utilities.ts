import { Injector } from '@angular/core';
import { EntityClass, EntityProperty, EntityUtilities, OneOfPropertyMetadata, OneOfShapeMetadata, PropertyText, ResolvedOneOfShape, RowsArrayPropertyMetadata } from '@service-soft/ngx-entity/entity';

import { LARGE_WIDTH_CLASSES, MEDIUM_WIDTH_CLASSES, SMALL_WIDTH_CLASSES } from './entity-form-classes';
import { EntityFormArray, EntityFormField, EntityFormRow, EntityFormTab } from './entity-form-layout.model';
import { EntityFormMode } from './entity-form-mode.type';
import { EntityFormOneOf } from './entity-form-one-of.model';
import { EntityFormRuleProblem } from './entity-form-rule-problem.model';

// what has no position comes after what has one.
const AFTER_POSITIONED: number = Number.POSITIVE_INFINITY;

/**
 * What the fields of a group of properties are laid out with: the entity, or an object in it.
 */
type LayoutContext<T> = {
    /**
     * Whether the form creates an entity or edits one.
     */
    mode: EntityFormMode,
    /**
     * The values the conditions of the properties get.
     */
    values: Partial<T>,
    /**
     * The injector of the form, which the conditions of the properties run in.
     */
    injector: Injector,
    /**
     * The values of the entity an array is in, which the conditions of the properties of its objects that show as rows
     * get as well, undefined for any other property.
     */
    parent: object | undefined,
    /**
     * The path of the object, undefined for the entity itself.
     */
    path: string | undefined,
    /**
     * Whether the fields are optional, as those of an object that isn't required and is empty.
     */
    optional: boolean,
    /**
     * Whether the fields may be emptied although they need a value, as those of an object that isn't required.
     */
    clearable: boolean,
    /**
     * Whether every field is read-only, whatever its property says.
     */
    readonly: boolean
};

/**
 * Lays out the fields of an entity form.
 */
export abstract class EntityFormUtilities {
    /**
     * Resolves the tabs of a form, their rows and the fields in them, from the positions of the properties. A property
     * without a tab is on the first, and a tab 'last' comes after every numbered one, with the number after the highest
     * of the class. The properties without a row share one after the others, and the ones without an order come last in
     * their row; otherwise they keep the order of the class. A property the form doesn't display, or leaves out when
     * creating or editing, is left out. An inline object gets the rows of the properties of its class, laid out the
     * same way, whose values are at the path of the object.
     * @param properties - The properties of the entity.
     * @param mode - Whether the form creates an entity or edits one.
     * @param values - The values of the form, which conditions depend on.
     * @param injector - The injector of the form, which the conditions run in.
     * @param tabLabel - The label of a tab none of whose properties names it.
     * @param readonly - Whether every field is read-only, whatever its property says.
     * @returns The tabs, in order.
     */
    static resolveTabs<T>(
        properties: EntityProperty<T>[],
        mode: EntityFormMode,
        values: Partial<T>,
        injector: Injector,
        tabLabel: (tab: number) => string,
        readonly: boolean = false
    ): EntityFormTab<T>[] {
        const shown: EntityProperty<T>[] = this.resolveShown(properties, mode, values, injector);
        const lastTab: number = this.resolveLastTab(properties);
        return this.resolveGroups(shown, property => this.resolveTab(property, lastTab)).map(([tab, inTab]) => {
            const tabName: PropertyText | undefined = inTab.find(property => property.metadata.position.tabName != undefined)
                ?.metadata.position.tabName;
            return {
                tab,
                label: tabName == undefined ? tabLabel(tab) : EntityUtilities.resolveText(tabName, injector),
                rows: this.resolveRows(inTab, {
                    mode,
                    values,
                    injector,
                    parent: undefined,
                    path: undefined,
                    optional: false,
                    clearable: false,
                    readonly
                })
            };
        });
    }

    // counted from every property, also the ones the form doesn't show right now: the last tab keeps its number, which
    // is its value in the tabs, when a condition hides another tab. Never 1, whose default label is the first tab's.
    private static resolveLastTab<T>(properties: EntityProperty<T>[]): number {
        const tabs: number[] = properties.flatMap(({ metadata }) => {
            return typeof metadata.position.tab === 'number' ? [metadata.position.tab] : [];
        });
        return Math.max(1, ...tabs) + 1;
    }

    private static resolveTab<T>(property: EntityProperty<T>, lastTab: number): number {
        const tab: number | 'last' | undefined = property.metadata.position.tab;
        return tab === 'last' ? lastTab : tab ?? 1;
    }

    private static resolveShown<T>(
        properties: EntityProperty<T>[],
        mode: EntityFormMode,
        values: Partial<T>,
        injector: Injector,
        parent?: object
    ): EntityProperty<T>[] {
        // the field of a relation edits its joinColumn, which needs no field of its own.
        const joinColumns: Set<string> = new Set(properties.flatMap(({ metadata }) => {
            return EntityUtilities.isToOneRelation(metadata) ? [metadata.joinColumn] : [];
        }));
        return properties.filter(property => {
            const omitted: boolean = mode === 'create' ? property.metadata.omitForCreate : property.metadata.omitForUpdate;
            return !joinColumns.has(property.key)
                && !omitted
                && EntityUtilities.resolveCondition(property.metadata.display, values, injector, parent, mode);
        });
    }

    private static resolveRows<T>(properties: EntityProperty<T>[], context: LayoutContext<T>): EntityFormRow<T>[] {
        return this.resolveGroups(properties, property => property.metadata.position.row ?? AFTER_POSITIONED).map(([row, inRow]) => ({
            key: row === AFTER_POSITIONED ? 'rest' : String(row),
            fields: this.resolveAlignment([...inRow]
                .sort((a, b) => (a.metadata.position.order ?? AFTER_POSITIONED) - (b.metadata.position.order ?? AFTER_POSITIONED))
                .flatMap(property => this.resolveFields(property, context)))
        }));
    }

    // a checkbox or switch that doesn't take the whole row lines up with the boxes of the inputs in it, whose labels are
    // above them. The fields of the rest flow into the rows of the grid, so there it counts the inputs of all of them.
    private static resolveAlignment<T>(fields: EntityFormField<T>[]): EntityFormField<T>[] {
        const hasInputs: boolean = fields.some(field => field.rows == undefined && !this.isInline(field));
        return fields.map(field => ({
            ...field,
            alignWithInputs: hasInputs && this.isInline(field) && field.property.metadata.defaultWidths[0] < 12
        }));
    }

    // a checkbox or a switch has its label next to it, not above it.
    private static isInline<T>(field: EntityFormField<T>): boolean {
        const { metadata } = field.property;
        return metadata.type === 'boolean' && metadata.displayStyle !== 'dropdown';
    }

    /**
     * Finds the oneOf properties of the values of a form, with the shape the value of each is, also those inside inline
     * objects.
     * @param entity - The class of the entity.
     * @param values - The values of the form.
     * @param path - The path of the object the values are of, undefined for the entity itself.
     * @returns The oneOf properties, by the paths of their values.
     */
    static findOneOfs(entity: EntityClass<object>, values: Partial<object>, path?: string): EntityFormOneOf[] {
        return EntityUtilities.resolveProperties(entity).flatMap(({ key, metadata }) => {
            const valuePath: string = path == undefined ? key : `${path}.${key}`;
            const value: unknown = Reflect.get(values, key);
            if (metadata.type === 'oneOf') {
                return [{ path: valuePath, metadata, shape: EntityUtilities.resolveOneOfShape(metadata, value, values) }];
            }
            const isInline: boolean = metadata.type === 'object' && metadata.displayStyle === 'inline';
            return metadata.type === 'object' && isInline && typeof value === 'object' && value != undefined
                ? this.findOneOfs(metadata.cls(), value, valuePath)
                : [];
        });
    }

    // a oneOf shows the field of the shape its value is in its place. Without a shape of the entity, a select of the
    // shape comes first, with the field of the value at its path in zibri's { shape, value }. Their conditions get the
    // values the oneOf's get.
    private static resolveFields<T>(property: EntityProperty<T>, context: LayoutContext<T>): EntityFormField<T>[] {
        const { metadata } = property;
        if (metadata.type !== 'oneOf') {
            return [this.resolveField(property, context)];
        }
        const value: unknown = Reflect.get(context.values, property.key);
        const shape: ResolvedOneOfShape<T> | undefined = EntityUtilities.resolveOneOfShape(metadata, value, context.values);
        if (metadata.shape != undefined) {
            return shape == undefined ? [] : [this.resolveField(this.resolveShapeProperty(property.key, shape.metadata), context)];
        }
        const path: string = context.path == undefined ? property.key : `${context.path}.${property.key}`;
        const wrapper: LayoutContext<T> = { ...context, path };
        const select: EntityFormField<T> = { ...this.resolveField(this.resolveShapeSelect(metadata), wrapper), path: context.path };
        if (shape == undefined) {
            return [select];
        }
        const field: EntityFormField<T> = this.resolveField(this.resolveShapeProperty('value', shape.metadata), wrapper, shape.value);
        return [select, { ...field, path: context.path }];
    }

    private static resolveShapeProperty<T>(key: string, metadata: OneOfShapeMetadata<T>): EntityProperty<T> {
        return { key, metadata };
    }

    // the shapes as the members of an enum, which makes it a select.
    private static resolveShapeSelect<T>(metadata: OneOfPropertyMetadata<T>): EntityProperty<T> {
        const names: Record<string, string> = Object.fromEntries(Object.keys(metadata.shapes).map(name => [name, name]));
        return {
            key: 'shape',
            metadata: {
                displayName: metadata.shapeDisplayName ?? metadata.displayName,
                description: undefined,
                required: metadata.required,
                display: true,
                readonly: metadata.readonly,
                locked: metadata.locked,
                omitForCreate: false,
                omitForUpdate: false,
                defaultWidths: metadata.defaultWidths,
                position: {},
                default: undefined,
                change: undefined,
                type: 'string',
                displayStyle: 'dropdown',
                format: undefined,
                minLength: undefined,
                maxLength: undefined,
                regex: undefined,
                validate: undefined,
                enum: names,
                enumLabels: metadata.shapeLabels,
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
            }
        };
    }

    // the value of an inline object is the one of its key in the values, unless the caller has it, like a oneOf.
    private static resolveField<T>(
        property: EntityProperty<T>,
        context: LayoutContext<T>,
        value: unknown = Reflect.get(context.values, property.key)
    ): EntityFormField<T> {
        const { metadata } = property;
        const { mode, values, injector, parent, path, optional } = context;
        const [large, medium, small] = metadata.defaultWidths;
        // what the form shows of a locked value isn't the value, so the user may only fill it in for a new entity.
        const locked: boolean = mode === 'update' && EntityUtilities.resolveCondition(metadata.locked, values, injector, parent, mode);
        const readonly: boolean = context.readonly
            || locked
            || EntityUtilities.resolveCondition(metadata.readonly, values, injector, parent, mode);
        // an entity that exists has a password already, which an empty field keeps.
        const keepsPassword: boolean = mode === 'update' && metadata.type === 'string' && metadata.password;
        // the user can't fill in what they can't change, like an id the server set.
        const required: boolean = !readonly
            && !keepsPassword
            && !optional
            && EntityUtilities.resolveCondition(metadata.required, values, injector, parent, mode);
        const key: string = EntityUtilities.getValueKey(property);
        const valueKey: string = path == undefined ? key : `${path}.${key}`;
        const objectContext: LayoutContext<object> = {
            mode,
            values: {},
            injector,
            parent,
            path: valueKey,
            optional: !required,
            clearable: false,
            readonly
        };
        return {
            property,
            valueKey,
            path,
            classes: `${SMALL_WIDTH_CLASSES[small]} ${MEDIUM_WIDTH_CLASSES[medium]} ${LARGE_WIDTH_CLASSES[large]}`,
            required,
            clearable: context.clearable,
            readonly,
            locked,
            alignWithInputs: false,
            rows: metadata.type === 'object' && metadata.displayStyle === 'inline'
                ? this.resolveObjectRows(metadata.cls(), metadata.omit, value, objectContext)
                : undefined,
            array: EntityUtilities.isRowsArray(metadata)
                ? this.resolveArray(metadata, value, { ...context, path: valueKey, readonly })
                : undefined
        };
    }

    // the fields of each object are laid out like those of an inline object, at its path, and its conditions get the
    // object and, as their second argument, the values the array is in, which is the context the array has.
    private static resolveArray<T>(metadata: RowsArrayPropertyMetadata<T>, value: unknown, context: LayoutContext<T>): EntityFormArray {
        const items: unknown[] = Array.isArray(value) ? value : [];
        const properties: EntityProperty<object>[] = EntityUtilities.resolveProperties(metadata.items.cls());
        const parent: object = context.values;
        const readonly: boolean = context.readonly;
        const maxItems: number | undefined = EntityUtilities.resolveNumberBound(
            metadata.maxItems,
            context.values,
            context.injector,
            context.parent
        );
        return {
            items: items.map((item, index) => {
                const values: Partial<object> = typeof item === 'object' && item != undefined ? item : {};
                const path: string = `${context.path ?? ''}.${index}`;
                const shown: EntityProperty<object>[] = this.resolveShown(properties, context.mode, values, context.injector, parent);
                const itemContext: LayoutContext<object> = {
                    mode: context.mode,
                    values,
                    injector: context.injector,
                    parent,
                    path,
                    optional: false,
                    clearable: false,
                    readonly
                };
                return { path, rows: this.resolveRows(shown, itemContext) };
            }),
            canAdd: !readonly && (maxItems == undefined || items.length < maxItems),
            canRemove: !readonly
                && items.length > EntityUtilities.resolveMinItems(metadata, context.values, context.injector, context.parent)
        };
    }

    /**
     * Resolves what the rules of the classes of the objects of the arrays that show them as rows find wrong with them,
     * also of those in inline objects and in other rows. The rules of the entity itself are those of
     * EntityUtilities.validateEntity.
     * @param entity - The class of the entity, or of an object in it.
     * @param values - Its values.
     * @param injector - The injector of the form, which a rule that injects needs.
     * @param path - The path of the object, undefined for the entity itself.
     * @returns The problems, each at the path of its property, like 'lines.0.debit', or of its object, like 'lines.0'.
     */
    static resolveItemProblems(entity: EntityClass<object>, values: object, injector: Injector, path?: string): EntityFormRuleProblem[] {
        return EntityUtilities.resolveProperties(entity).flatMap(({ key, metadata }) => {
            const value: unknown = Reflect.get(values, key);
            const valuePath: string = path == undefined ? key : `${path}.${key}`;
            if (metadata.type === 'object' && metadata.displayStyle === 'inline' && typeof value === 'object' && value != undefined) {
                return this.resolveItemProblems(metadata.cls(), value, injector, valuePath);
            }
            if (!EntityUtilities.isRowsArray(metadata) || !Array.isArray(value)) {
                return [];
            }
            const cls: EntityClass<object> = metadata.items.cls();
            return value.flatMap((item: unknown, index) => {
                if (typeof item !== 'object' || item == undefined) {
                    return [];
                }
                const itemPath: string = `${valuePath}.${index}`;
                const own: EntityFormRuleProblem[] = EntityUtilities.validateEntity(cls, item, injector).map(({ property, message }) => ({
                    property: property == undefined ? itemPath : `${itemPath}.${property}`,
                    message
                }));
                return [...own, ...this.resolveItemProblems(cls, item, injector, itemPath)];
            });
        });
    }

    // the conditions of the properties of an object get the object, not the entity. Its fields are only optional while
    // the object is: until one of them has a value. The ones the property omits aren't there at all. They stay clearable
    // while it has one, as emptying all of them leaves the object out: else a select required by its own value couldn't
    // be emptied again.
    private static resolveObjectRows(
        cls: EntityClass<object>,
        omit: string[],
        value: unknown,
        context: LayoutContext<object>
    ): EntityFormRow<object>[] {
        const values: Partial<object> = typeof value === 'object' && value != undefined ? value : {};
        const properties: EntityProperty<object>[] = EntityUtilities.resolveProperties(cls).filter(({ key }) => !omit.includes(key));
        const optional: boolean = context.optional && EntityUtilities.isEmpty(values);
        const shown: EntityProperty<object>[] = this.resolveShown(properties, context.mode, values, context.injector, context.parent);
        return this.resolveRows(shown, { ...context, values, optional, clearable: context.optional });
    }

    // groups by a number, in its order, each group keeping the order of the properties. Sort is stable.
    private static resolveGroups<T>(
        properties: EntityProperty<T>[],
        groupOf: (property: EntityProperty<T>) => number
    ): [number, EntityProperty<T>[]][] {
        const groups: Map<number, EntityProperty<T>[]> = new Map();
        for (const property of properties) {
            const group: number = groupOf(property);
            groups.set(group, [...groups.get(group) ?? [], property]);
        }
        return [...groups].sort(([a], [b]) => a - b);
    }
}