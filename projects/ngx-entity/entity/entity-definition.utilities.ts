import { ArrayItemDefinition,
    ArrayPropertyDefinition,
    BasePropertyDefinition,
    Callback,
    CallbackReference,
    CallbackReferenceUtilities,
    CustomPropertyDefinition,
    DatePropertyDefinition,
    DateRange as SharedDateRange,
    DateRangePropertyDefinition,
    EntityDefinition,
    EntityRule,
    ManyToManyPropertyDefinition,
    NumberPropertyDefinition,
    ObjectArrayItemDefinition,
    ObjectPropertyDefinition,
    OneToManyPropertyDefinition,
    OneOfPropertyDefinition,
    OneOfShapeDefinition,
    PropertyDefinition,
    SerializedRegExp,
    StringPropertyDefinition,
    ToOnePropertyDefinition } from '@service-soft/entity-form-definitions';

import { ArrayItemMetadata, ArrayPropertyMetadata } from './array-property-metadata.model';
import { BasePropertyMetadata } from './base-property-metadata.model';
import { CustomFieldLoader, CustomPropertyMetadata } from './custom-property-metadata.model';
import { DateBound, DatePropertyMetadata } from './date-property-metadata.model';
import { DateRangePropertyMetadata } from './date-range-property-metadata.model';
import { DateRange } from './date-range.model';
import { EntityClass } from './entity-class.type';
import { EntityDefinitionsConfig } from './entity-definitions-config.model';
import { EntityRelationTarget } from './entity-relation-target.model';
import { ManyToManyPropertyMetadata } from './many-to-many-property-metadata.model';
import { NumberPropertyMetadata } from './number-property-metadata.model';
import { ObjectArrayItemMetadata } from './object-array-item-metadata.model';
import { ObjectPropertyMetadata } from './object-property-metadata.model';
import { OneOfPropertyMetadata, OneOfShapeMetadata } from './one-of-property-metadata.model';
import { OneToManyPropertyMetadata } from './one-to-many-property-metadata.model';
import { PropertyMetadata } from './property-metadata.type';
import { PropertyRegistryUtilities } from './property-registry.utilities';
import { ResolvedRelationColumn } from './relation-column.model';
import { StringPropertyMetadata } from './string-property-metadata.model';
import { ToOnePropertyMetadata } from './to-one-property-metadata.model';

/**
 * The property a definition is converted for, and what the conversion finds its callbacks, relations and components in.
 */
type DefinitionScope = {
    /**
     * The name of the entity, like 'Task'.
     */
    entityName: string,
    /**
     * The key of the property, like 'dueDate'.
     */
    key: string,
    /**
     * Every callback of the config, by its name.
     */
    callbacks: ReadonlyMap<string, Callback>,
    /**
     * The entities relations name, by their names.
     */
    relations: Record<string, EntityRelationTarget>,
    /**
     * The components custom fields name, by their names.
     */
    components: Record<string, CustomFieldLoader>
};

/**
 * The texts of the items of an array that may be a text or a callback.
 */
type ItemTextKey = 'addLabel' | 'addTitle' | 'editTitle';

/**
 * Turns the definitions an api serves into entity classes, which the forms and tables of ngx-entity take like any
 * other.
 */
export abstract class EntityDefinitionUtilities {
    /**
     * Resolves the class of an entity from its definition, like
     * `EntityDefinitionUtilities.resolveEntityClass(definition, inject(ENTITY_DEFINITIONS_CONFIG))`. Each call makes a
     * new class, so a definition that changed makes a class with the change.
     * @param definition - The definition, as the api sent it.
     * @param config - The callbacks, relations and components of the app, see provideEntityDefinitions.
     * @returns The class, whose properties are those of the definition.
     * @throws {Error} When the definition references a callback or names an entity or a component the config doesn't
     * have.
     */
    static resolveEntityClass(definition: EntityDefinition, config: EntityDefinitionsConfig): EntityClass<object> {
        return this.resolveClass(definition, this.resolveCallbacks(config), config.relations, config.components);
    }

    private static resolveCallbacks(config: EntityDefinitionsConfig): ReadonlyMap<string, Callback> {
        const callbacks: Map<string, Callback> = new Map();
        for (const set of config.callbacks) {
            for (const [name, callback] of set.callbacks) {
                // two sets of one entity would decide by their order which callback a reference gets.
                if (callbacks.has(name)) {
                    throw new Error(
                        `The callback '${name}' is registered twice. Did you add the callbacks of ${set.entityName} to `
                        + 'provideEntityDefinitions more than once?'
                    );
                }
                callbacks.set(name, callback);
            }
        }
        return callbacks;
    }

    private static resolveClass(
        definition: EntityDefinition,
        callbacks: ReadonlyMap<string, Callback>,
        relations: Record<string, EntityRelationTarget>,
        components: Record<string, CustomFieldLoader>
    ): EntityClass<object> {
        // a class of its own, whose prototype is typed, unlike the one of an EntityClass.
        /**
         * The entity of the definition, named after it, which shows in the messages of the forms and in the debugger.
         */
        class DefinedEntity {}
        Object.defineProperty(DefinedEntity, 'name', { value: definition.name });
        for (const property of definition.properties) {
            const scope: DefinitionScope = { entityName: definition.name, key: property.key, callbacks, relations, components };
            PropertyRegistryUtilities.register(DefinedEntity.prototype, property.key, this.resolveMetadata(property.definition, scope));
        }
        for (const reference of definition.validate) {
            const scope: DefinitionScope = { entityName: definition.name, key: 'validate', callbacks, relations, components };
            PropertyRegistryUtilities.registerRule(DefinedEntity, this.resolveCallback<EntityRule<object>>(reference, scope));
        }
        return DefinedEntity;
    }

    private static resolveMetadata(definition: PropertyDefinition, scope: DefinitionScope): PropertyMetadata<object> {
        switch (definition.type) {
            case 'string': {
                return this.resolveStringMetadata(definition, scope);
            }
            case 'number': {
                return this.resolveNumberMetadata(definition, scope);
            }
            case 'file': {
                return { ...definition, ...this.resolveBase<never, never>(definition, scope, value => value) };
            }
            case 'oneOf': {
                return this.resolveOneOfMetadata(definition, scope);
            }
            case 'boolean':
            case 'date':
            case 'dateRange':
            case 'object':
            case 'array': {
                return this.resolveShapeMetadata(definition, scope);
            }
            case 'manyToOne':
            case 'belongsToOne': {
                return this.resolveToOneMetadata(definition, scope);
            }
            case 'oneToMany': {
                return this.resolveOneToManyMetadata(definition, scope);
            }
            case 'manyToMany': {
                return this.resolveManyToManyMetadata(definition, scope);
            }
            case 'custom': {
                return this.resolveCustomMetadata(definition, scope);
            }
        }
    }

    // the kinds a shape of a oneOf can be, which are properties of their own as well.
    private static resolveShapeMetadata(definition: OneOfShapeDefinition, scope: DefinitionScope): OneOfShapeMetadata<object> {
        switch (definition.type) {
            case 'string': {
                return this.resolveStringMetadata(definition, scope);
            }
            case 'number': {
                return this.resolveNumberMetadata(definition, scope);
            }
            case 'boolean': {
                return {
                    ...definition,
                    ...this.resolveBase(definition, scope, value => value),
                    mustBeChecked: this.resolveValueOrCallback(definition.mustBeChecked, scope)
                };
            }
            case 'date': {
                return this.resolveDateMetadata(definition, scope);
            }
            case 'dateRange': {
                return this.resolveDateRangeMetadata(definition, scope);
            }
            case 'object': {
                return this.resolveObjectMetadata(definition, scope);
            }
            case 'array': {
                return this.resolveArrayMetadata(definition, scope);
            }
        }
    }

    private static resolveShapesMetadata(
        shapes: Record<string, OneOfShapeDefinition>,
        scope: DefinitionScope
    ): Record<string, OneOfShapeMetadata<object>> {
        return Object.fromEntries(Object.entries(shapes).map(([name, shape]) => [name, this.resolveShapeMetadata(shape, scope)]));
    }

    private static resolveOneOfMetadata(definition: OneOfPropertyDefinition, scope: DefinitionScope): OneOfPropertyMetadata<object> {
        const shapes: Record<string, OneOfShapeMetadata<object>> = this.resolveShapesMetadata(definition.shapes, scope);
        return {
            ...definition,
            ...this.resolveBase(definition, scope, value => value),
            shape: this.findCallback(definition.shape, scope),
            shapes,
            shapeDisplayName: this.resolveValueOrCallback(definition.shapeDisplayName, scope)
        };
    }

    private static resolveBase<S, V>(
        definition: BasePropertyDefinition<S>,
        scope: DefinitionScope,
        resolveValue: (value: S) => V
    ): BasePropertyMetadata<object, V> {
        return {
            displayName: this.resolveValueOrCallback(definition.displayName, scope),
            description: this.resolveValueOrCallback(definition.description, scope),
            required: this.resolveValueOrCallback(definition.required, scope),
            display: this.resolveValueOrCallback(definition.display, scope),
            readonly: this.resolveValueOrCallback(definition.readonly, scope),
            locked: this.resolveValueOrCallback(definition.locked, scope),
            omitForCreate: definition.omitForCreate,
            omitForUpdate: definition.omitForUpdate,
            defaultWidths: definition.defaultWidths,
            position: definition.position,
            default: this.resolveDefault(definition.default, scope, resolveValue),
            change: this.findCallback(definition.change, scope)
        };
    }

    private static resolveDefault<S, V>(
        value: S | CallbackReference | undefined,
        scope: DefinitionScope,
        resolveValue: (value: S) => V
    ): V | (() => V) | undefined {
        if (value === undefined) {
            return undefined;
        }
        return CallbackReferenceUtilities.isReference(value) ? this.resolveCallback(value, scope) : resolveValue(value);
    }

    private static resolveStringMetadata(definition: StringPropertyDefinition, scope: DefinitionScope): StringPropertyMetadata<object> {
        return {
            ...definition,
            ...this.resolveBase(definition, scope, value => value),
            regex: this.resolveRegExp(definition.regex),
            validate: this.findCallback(definition.validate, scope),
            options: this.resolveValueOrCallback(definition.options, scope),
            placeholder: this.resolveValueOrCallback(definition.placeholder, scope),
            loadOptions: this.findCallback(definition.loadOptions, scope),
            searchOptions: this.findCallback(definition.searchOptions, scope),
            loadOptionsDependsOn: definition.loadOptionsDependsOn
        };
    }

    private static resolveNumberMetadata(definition: NumberPropertyDefinition, scope: DefinitionScope): NumberPropertyMetadata<object> {
        return {
            ...definition,
            ...this.resolveBase(definition, scope, value => value),
            min: this.resolveValueOrCallback(definition.min, scope),
            max: this.resolveValueOrCallback(definition.max, scope),
            step: this.resolveValueOrCallback(definition.step, scope),
            formatValue: this.findCallback(definition.formatValue, scope),
            options: this.resolveValueOrCallback(definition.options, scope),
            placeholder: this.resolveValueOrCallback(definition.placeholder, scope),
            loadOptions: this.findCallback(definition.loadOptions, scope),
            loadOptionsDependsOn: definition.loadOptionsDependsOn
        };
    }

    private static resolveDateMetadata(definition: DatePropertyDefinition, scope: DefinitionScope): DatePropertyMetadata<object> {
        return {
            ...definition,
            ...this.resolveBase(definition, scope, value => new Date(value)),
            after: this.resolveDateBound(definition.after, scope),
            before: this.resolveDateBound(definition.before, scope),
            filter: this.findCallback(definition.filter, scope)
        };
    }

    private static resolveDateRangeMetadata(
        definition: DateRangePropertyDefinition,
        scope: DefinitionScope
    ): DateRangePropertyMetadata<object> {
        return {
            ...definition,
            ...this.resolveBase(definition, scope, value => this.resolveDateRange(value)),
            after: this.resolveDateBound(definition.after, scope),
            before: this.resolveDateBound(definition.before, scope),
            filter: this.findCallback(definition.filter, scope),
            startBefore: this.resolveDateBound(definition.startBefore, scope),
            endAfter: this.resolveDateBound(definition.endAfter, scope)
        };
    }

    private static resolveObjectMetadata(definition: ObjectPropertyDefinition, scope: DefinitionScope): ObjectPropertyMetadata<object> {
        const nested: EntityClass<object> = this.resolveClass(definition.cls, scope.callbacks, scope.relations, scope.components);
        return {
            ...definition,
            ...this.resolveBase(definition, scope, value => value),
            cls: () => nested,
            options: this.resolveValueOrCallback(definition.options, scope),
            loadOptions: this.findCallback(definition.loadOptions, scope),
            loadOptionsDependsOn: definition.loadOptionsDependsOn
        };
    }

    private static resolveArrayMetadata(definition: ArrayPropertyDefinition, scope: DefinitionScope): ArrayPropertyMetadata<object> {
        return {
            ...definition,
            ...this.resolveBase(definition, scope, value => value),
            minItems: this.resolveValueOrCallback(definition.minItems, scope),
            maxItems: this.resolveValueOrCallback(definition.maxItems, scope),
            summary: this.findCallback(definition.summary, scope),
            items: this.resolveItems(definition.items, scope)
        };
    }

    private static resolveItems(items: ArrayItemDefinition, scope: DefinitionScope): ArrayItemMetadata<object> {
        switch (items.type) {
            case 'string': {
                return {
                    ...items,
                    loadOptions: this.findCallback(items.loadOptions, scope),
                    loadOptionsDependsOn: items.loadOptionsDependsOn,
                    regex: this.resolveRegExp(items.regex)
                };
            }
            case 'number': {
                return items;
            }
            case 'date':
            case 'dateRange': {
                return {
                    ...items,
                    after: this.resolveDateBound(items.after, scope),
                    before: this.resolveDateBound(items.before, scope),
                    filter: this.findCallback(items.filter, scope)
                };
            }
            case 'object': {
                const nested: EntityClass<object> = this.resolveClass(items.cls, scope.callbacks, scope.relations, scope.components);
                return { ...items, ...this.resolveItemTexts(items, scope), cls: () => nested };
            }
            case 'oneOf': {
                return { ...items, ...this.resolveItemTexts(items, scope), shapes: this.resolveShapesMetadata(items.shapes, scope) };
            }
        }
    }

    private static resolveToOneMetadata(definition: ToOnePropertyDefinition, scope: DefinitionScope): ToOnePropertyMetadata<object> {
        return {
            ...definition,
            ...this.resolveBase<never, never>(definition, scope, value => value),
            ...this.resolveRelationTarget(definition.target, scope),
            filter: this.findCallback(definition.filter, scope)
        };
    }

    private static resolveOneToManyMetadata(
        definition: OneToManyPropertyDefinition,
        scope: DefinitionScope
    ): OneToManyPropertyMetadata<object> {
        const columns: ResolvedRelationColumn[] = definition.columns.map(column => {
            return typeof column === 'string' ? column : { ...column, value: this.findCallback(column.value, scope) };
        });
        return {
            ...definition,
            ...this.resolveBase<never, never>(definition, scope, value => value),
            ...this.resolveRelationTarget(definition.target, scope),
            columns,
            canCreate: this.resolveValueOrCallback(definition.canCreate, scope),
            canUpdate: this.resolveValueOrCallback(definition.canUpdate, scope),
            canDelete: this.resolveValueOrCallback(definition.canDelete, scope),
            actions: this.findCallback(definition.actions, scope) ?? (() => [])
        };
    }

    private static resolveManyToManyMetadata(
        definition: ManyToManyPropertyDefinition,
        scope: DefinitionScope
    ): ManyToManyPropertyMetadata<object> {
        return {
            ...definition,
            ...this.resolveBase(definition, scope, value => value),
            ...this.resolveRelationTarget(definition.target, scope)
        };
    }

    private static resolveCustomMetadata(definition: CustomPropertyDefinition, scope: DefinitionScope): CustomPropertyMetadata<object> {
        return {
            ...definition,
            ...this.resolveBase(definition, scope, value => value),
            component: this.resolveComponent(definition.component, scope),
            isEqual: this.findCallback(definition.isEqual, scope)
        };
    }

    private static resolveComponent(name: string, scope: DefinitionScope): CustomFieldLoader {
        // only a component of its own, not a member of every object like 'constructor'
        const component: CustomFieldLoader | undefined = Object.hasOwn(scope.components, name) ? scope.components[name] : undefined;
        if (component == undefined) {
            throw new Error(
                `The custom field ${scope.entityName}.${scope.key} names the component '${name}', which the app doesn't have. Did you `
                + `forget to add it to provideEntityDefinitions({ components: { '${name}': async () => ... } })?`
            );
        }
        return component;
    }

    private static resolveRelationTarget(name: string, scope: DefinitionScope): EntityRelationTarget {
        const target: EntityRelationTarget | undefined = scope.relations[name];
        if (target == undefined) {
            throw new Error(
                `The relation ${scope.entityName}.${scope.key} names the entity '${name}', which the app doesn't have. Did you `
                + `forget to add it to provideEntityDefinitions({ relations: { ${name}: { target: () => ..., service: () => ... } } })?`
            );
        }
        return target;
    }

    private static resolveDateBound(value: string | CallbackReference | undefined, scope: DefinitionScope): DateBound<object> | undefined {
        if (value === undefined) {
            return undefined;
        }
        return CallbackReferenceUtilities.isReference(value) ? this.resolveCallback(value, scope) : new Date(value);
    }

    private static resolveDateRange(value: SharedDateRange<string>): DateRange {
        return { start: new Date(value.start), end: new Date(value.end) };
    }

    private static resolveRegExp(value: string | SerializedRegExp | undefined): RegExp | string | undefined {
        return typeof value === 'object' ? new RegExp(value.source, value.flags) : value;
    }

    // the texts of the items of an array of objects or of oneOf items, which are typed alike.
    private static resolveItemTexts(
        items: Pick<ObjectArrayItemDefinition, ItemTextKey>,
        scope: DefinitionScope
    ): Pick<ObjectArrayItemMetadata, ItemTextKey> {
        return {
            addLabel: items.addLabel == undefined ? undefined : this.resolveValueOrCallback(items.addLabel, scope),
            addTitle: items.addTitle == undefined ? undefined : this.resolveValueOrCallback(items.addTitle, scope),
            editTitle: items.editTitle == undefined ? undefined : this.resolveValueOrCallback(items.editTitle, scope)
        };
    }

    // a value of the definition as it is, or the callback its reference names.
    private static resolveValueOrCallback<V, F>(value: V | CallbackReference, scope: DefinitionScope): V | F {
        return CallbackReferenceUtilities.isReference(value) ? this.resolveCallback<F>(value, scope) : value;
    }

    private static findCallback<F>(reference: CallbackReference | undefined, scope: DefinitionScope): F | undefined {
        return reference == undefined ? undefined : this.resolveCallback<F>(reference, scope);
    }

    private static resolveCallback<F>(reference: CallbackReference, scope: DefinitionScope): F {
        const callback: Callback | undefined = scope.callbacks.get(reference.callback);
        if (callback == undefined) {
            throw new Error(
                `The definition of ${scope.entityName}.${scope.key} references the callback '${reference.callback}', which `
                + `the app doesn't have. Did you forget to add the callbacks of ${scope.entityName}, defined with `
                + 'EntityCallbacksUtilities.define, to provideEntityDefinitions?'
            );
        }
        // the one cast of the conversion: the registry keeps callbacks of every signature by their names, and the types
        // of EntityCallbacks said which signature the callback of a field has when it was defined.
        return callback as F;
    }
}