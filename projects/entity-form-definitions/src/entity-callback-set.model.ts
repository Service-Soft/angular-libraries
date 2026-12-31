import { CallbackReferenceUtilities } from './callback-reference.utilities';
import { Callback } from './callback.type';
import { EntityCallbacks, EntityLevelCallbacks, PropertyCallbacks } from './entity-callbacks.model';
import { EntityConditionCallback } from './entity-condition-callback.type';
import { EntityProblemMessages } from './entity-problem-messages.type';
import { EntityRuleProblem } from './entity-rule-problem.model';
import { EntityRule } from './entity-rule.type';

/**
 * A field of the metadata of a property that takes a callback of its own, rather than the ones of its items, shapes or
 * columns.
 */
export type PropertyCallbackField = Exclude<keyof PropertyCallbacks<unknown, unknown>, 'items' | 'columns' | 'shapes'>;

/**
 * A field of the metadata of a property whose callback says yes or no of the entity.
 */
export type PropertyConditionField = 'required' | 'display' | 'readonly' | 'locked' | 'mustBeChecked';

/**
 * The callback of a field of a property of the entity T.
 */
export type PropertyCallback<T, K extends keyof T, F extends PropertyCallbackField>
    = NonNullable<PropertyCallbacks<T, NonNullable<T[K]>>[F]>;

/**
 * The callbacks of the shapes of the oneOf K of the entity T, by their names.
 */
export type ShapeCallbacksOf<T, K extends keyof T> = NonNullable<PropertyCallbacks<T, NonNullable<T[K]>>['shapes']>;

/**
 * The name of a shape of the oneOf K of the entity T.
 */
export type ShapeName<T, K extends keyof T> = keyof ShapeCallbacksOf<T, K> & string;

/**
 * The callback of a field of a shape of the oneOf K of the entity T.
 */
export type ShapeCallback<T, K extends keyof T, S extends ShapeName<T, K>, F extends PropertyCallbackField>
    = NonNullable<ShapeCallbacksOf<T, K>[S]> extends infer C ? (F extends keyof C ? NonNullable<C[F]> : never) : never;

/**
 * The callbacks of the shapes of the oneOf items of the array K of the entity T, by their names.
 */
export type ItemShapeCallbacksOf<T, K extends keyof T>
    = NonNullable<NonNullable<PropertyCallbacks<T, NonNullable<T[K]>>['items']>['shapes']>;

/**
 * The name of a shape of the oneOf items of the array K of the entity T.
 */
export type ItemShapeName<T, K extends keyof T> = keyof ItemShapeCallbacksOf<T, K> & string;

/**
 * The callback of a field of a shape of the oneOf items of the array K of the entity T.
 */
export type ItemShapeCallback<T, K extends keyof T, S extends ItemShapeName<T, K>, F extends PropertyCallbackField>
    = NonNullable<ItemShapeCallbacksOf<T, K>[S]> extends infer C ? (F extends keyof C ? NonNullable<C[F]> : never) : never;

/**
 * What both kinds of callback sets of an entity have: the callbacks of its properties, for the decorators.
 */
export abstract class BaseEntityCallbackSet<T> {
    /**
     * Holds the callbacks of the properties of an entity.
     * @param entityName - The name of the entity, like 'Invoice'.
     * @param properties - The callbacks, by the keys of the properties and the fields they are in.
     * @param negatedCallbacks - The negations getNegated handed out, by the names of the callbacks they negate, which
     * the sets of one entity share, so each is one function, which the api recognizes by its identity.
     */
    constructor(
        readonly entityName: string,
        protected readonly properties: EntityCallbacks<T>,
        protected readonly negatedCallbacks: Map<string, EntityConditionCallback<T>>
    ) {}

    /**
     * Gets the callback of a field of a property, to give it to a decorator as well, like
     * `@Property.date({ required: TASK_CALLBACKS.get('dueDate', 'required') })`.
     * @param key - The key of the property, like 'dueDate'.
     * @param field - The field of its metadata, like 'required'.
     * @returns The callback.
     * @throws {Error} When the set has no such callback.
     */
    get<K extends keyof T & string, F extends PropertyCallbackField>(key: K, field: F): PropertyCallback<T, K, F> {
        const callback: PropertyCallbacks<T, NonNullable<T[K]>>[F] | undefined = this.properties[key]?.[field];
        if (callback == undefined) {
            throw new Error(
                `${this.entityName} has no callback ${key}.${field}. Did you forget it in EntityCallbacksUtilities.define?`
            );
        }
        return callback;
    }

    /**
     * Gets the callback of a field of a shape of a oneOf, to give it to the form of the shape as well, like
     * `shapes: { phone: { validate: CUSTOMER_CALLBACKS.getShape('contact', 'phone', 'validate') } }`.
     * @param key - The key of the oneOf, like 'contact'.
     * @param shape - The name of the shape, like 'phone'.
     * @param field - The field of its metadata, like 'validate'.
     * @returns The callback.
     * @throws {Error} When the set has no such callback.
     */
    getShape<K extends keyof T & string, S extends ShapeName<T, K>, F extends PropertyCallbackField>(
        key: K,
        shape: S,
        field: F
    ): ShapeCallback<T, K, S, F> {
        // the types of the shapes are mapped by their names, which TypeScript can't follow into a field: EntityCallbacks
        // said which callback the field of the shape has when it was defined.
        return this.findShapeCallback(this.properties[key]?.shapes, `${key}.shapes`, shape, field) as ShapeCallback<T, K, S, F>;
    }

    /**
     * Gets the callback of a field of a shape of the oneOf items of an array, to give it to the form of the shape as
     * well, like `items: { shapes: { phone: { validate: CUSTOMER_CALLBACKS.getItemShape('contacts', 'phone', 'validate') } } }`.
     * @param key - The key of the array, like 'contacts'.
     * @param shape - The name of the shape, like 'phone'.
     * @param field - The field of its metadata, like 'validate'.
     * @returns The callback.
     * @throws {Error} When the set has no such callback.
     */
    getItemShape<K extends keyof T & string, S extends ItemShapeName<T, K>, F extends PropertyCallbackField>(
        key: K,
        shape: S,
        field: F
    ): ItemShapeCallback<T, K, S, F> {
        // cast like the one of getShape
        const shapes: unknown = this.properties[key]?.items?.shapes;
        return this.findShapeCallback(shapes, `${key}.items.shapes`, shape, field) as ItemShapeCallback<T, K, S, F>;
    }

    /**
     * Gets the negation of the callback of a condition, like an `exclude` of the api that leaves a property out while
     * the form doesn't display it: `exclude: TASK_CALLBACKS.getNegated('notes', 'display')`. It is the same function
     * every time, so the api can tell which callback it negates.
     * @param key - The key of the property, like 'notes'.
     * @param field - The condition, like 'display'.
     * @returns A callback that says no where the condition says yes.
     * @throws {Error} When the set has no such callback.
     */
    getNegated<K extends keyof T & string>(key: K, field: PropertyConditionField): EntityConditionCallback<T> {
        const condition: EntityConditionCallback<T> = this.get(key, field);
        const name: string = `${this.entityName}.${key}.${field}`;
        const cached: EntityConditionCallback<T> | undefined = this.negatedCallbacks.get(name);
        if (cached != undefined) {
            return cached;
        }
        const negated: EntityConditionCallback<T> = (entity, parent, mode) => !condition(entity, parent, mode);
        this.negatedCallbacks.set(name, negated);
        return negated;
    }

    // the callback of a field of a shape, read from what the callbacks of the shapes are at runtime.
    private findShapeCallback(shapes: unknown, path: string, shape: string, field: string): unknown {
        const callbacks: unknown = typeof shapes === 'object' && shapes != undefined ? Reflect.get(shapes, shape) : undefined;
        const callback: unknown = typeof callbacks === 'object' && callbacks != undefined ? Reflect.get(callbacks, field) : undefined;
        if (callback == undefined) {
            throw new Error(
                `${this.entityName} has no callback ${path}.${shape}.${field}. Did you forget it in EntityCallbacksUtilities.define?`
            );
        }
        return callback;
    }
}

/**
 * The callbacks of an entity whose rule has no messages yet, as `withRule` makes them. Only `translate` makes it a
 * callback set the api and the frontend take, each with the messages in its own language.
 */
export class UntranslatedEntityCallbackSet<T, P extends EntityRuleProblem<T>> extends BaseEntityCallbackSet<T> {
    // makes the set with the rule translated. The rule is only in it: as a field, a function of T would make the set of
    // an entity no set of unknown ones, and neither the set withRule was called on
    private readonly createTranslated: <M extends string>(messages: ReadonlyMap<string, (values: unknown) => M>) => EntityCallbackSet<T, M>;

    /**
     * Holds the callbacks of an entity and its rule. Make one with `withRule` of a callback set.
     * @param entityName - The name of the entity, like 'JournalEntry'.
     * @param propertyCallbacks - The callbacks of its properties, by their names, like 'JournalEntry.date.required'.
     * @param properties - The callbacks, by the keys of the properties and the fields they are in.
     * @param negatedCallbacks - The negations of the set the rule was added to.
     * @param rule - The rule, which finds the problems P.
     */
    constructor(
        entityName: string,
        propertyCallbacks: ReadonlyMap<string, Callback>,
        properties: EntityCallbacks<T>,
        negatedCallbacks: Map<string, EntityConditionCallback<T>>,
        rule: (entity: T) => readonly P[]
    ) {
        super(entityName, properties, negatedCallbacks);
        this.createTranslated = messages => new EntityCallbackSet(
            entityName,
            propertyCallbacks,
            properties,
            negatedCallbacks,
            rule,
            messages
        );
    }

    /**
     * Gives each code of the rule its message, typed by the codes, so one left out or misspelled doesn't compile,
     * like `translate({ unbalanced: ({ difference }) => $localize\`Debits and credits differ by ${difference}\` })`.
     * The api translates with `$ts` of zibri, the frontend with `$localize`.
     * @param messages - The messages, by the codes of the rule, each a function of the values of its problem.
     * @returns The callbacks, with the rule translated.
     */
    translate<M extends string>(messages: EntityProblemMessages<P, M>): EntityCallbackSet<T, M> {
        // EntityProblemMessages gave each code the message of the values of its problems, which the set gives it again
        return this.createTranslated(new Map(Object.entries(messages) as [string, (values: unknown) => M][]));
    }
}

/**
 * The callbacks of an entity, by the names references find them by, as EntityCallbacksUtilities.define makes them,
 * with the messages of its rule of the type M, if it has one.
 */
export class EntityCallbackSet<T = unknown, M extends string = string> extends BaseEntityCallbackSet<T> {
    /**
     * The callbacks, by their names, like 'Invoice.dueDate.required', and the rule translated, like 'Invoice.validate'.
     */
    readonly callbacks: ReadonlyMap<string, Callback>;

    /**
     * Holds the callbacks of an entity. Make one with EntityCallbacksUtilities.define.
     * @param entityName - The name of the entity, like 'Invoice'.
     * @param callbacks - The callbacks of its properties, by their names, like 'Invoice.dueDate.required'.
     * @param properties - The callbacks, by the keys of the properties and the fields they are in.
     * @param negatedCallbacks - The negations getNegated handed out, which a set with a rule shares with the one it was
     * added to.
     * @param rule - The rule of the entity as a whole, if it has one.
     * @param messages - The messages of the codes of the rule, which make the type of its messages the one of the set.
     */
    constructor(
        entityName: string,
        callbacks: ReadonlyMap<string, Callback>,
        properties: EntityCallbacks<T>,
        negatedCallbacks: Map<string, EntityConditionCallback<T>> = new Map(),
        rule?: (entity: T) => readonly EntityRuleProblem<T>[],
        private readonly messages: ReadonlyMap<string, (values: unknown) => M> = new Map()
    ) {
        super(entityName, properties, negatedCallbacks);
        const translated: EntityRule<T, M> | undefined = rule == undefined
            ? undefined
            : entity => rule(entity).map(problem => ({
                property: problem.property,
                code: problem.code,
                message: this.findMessage(problem.code)(problem.values)
            }));
        this.callbacks = translated == undefined
            ? callbacks
            : new Map([...callbacks, [CallbackReferenceUtilities.createEntityReference(entityName, 'validate').callback, translated]]);
    }

    /**
     * Adds the rule of the entity as a whole, which its properties can't say on their own, like debits and credits
     * that have to be equal. It returns problems with a code and the values of their message, which `translate` of
     * the set it makes gives them: `withRule(entry => … ? [] : [{ code: 'unbalanced', values: { difference } }])`.
     * The codes are literal types, so the messages are typed by them.
     * @param rule - The rule, which gets an entity whose properties are all valid.
     * @returns The callbacks with the rule, untranslated.
     * @throws {Error} When the set has a rule already.
     */
    withRule<const R extends readonly EntityRuleProblem<T>[]>(rule: (entity: T) => R): UntranslatedEntityCallbackSet<T, R[number]> {
        if (this.findEntityCallback('validate') != undefined) {
            throw new Error(`${this.entityName} has a rule already.`);
        }
        return new UntranslatedEntityCallbackSet(this.entityName, this.callbacks, this.properties, this.negatedCallbacks, rule);
    }

    /**
     * Finds a callback of the entity as a whole, like its rule `validate`, translated, which zibri's `FormEntity`
     * checks.
     * @param field - The field, like 'validate'.
     * @returns The callback, or undefined while the set has none.
     */
    findEntityCallback<F extends keyof EntityLevelCallbacks<T, M>>(field: F): EntityLevelCallbacks<T, M>[F] {
        // the set holds it by its name, like the callbacks of the properties: the constructor translated the rule into
        // the type EntityLevelCallbacks says.
        const name: string = CallbackReferenceUtilities.createEntityReference(this.entityName, field).callback;
        return this.callbacks.get(name) as EntityLevelCallbacks<T, M>[F];
    }

    /**
     * Finds the name of a callback of the set, which a definition references it by.
     * @param searched - The callback, like the `required` of a decorator.
     * @returns The name, like 'Task.dueDate.required', or undefined for a callback the set doesn't have.
     */
    findName(searched: Callback): string | undefined {
        return [...this.callbacks].find(([, candidate]) => candidate === searched)?.[0];
    }

    /**
     * Finds the name of the callback a negation of getNegated negates.
     * @param searched - The negation, like the `exclude` of a decorator.
     * @returns The name, like 'Task.notes.display', or undefined for a function that is no negation of the set.
     */
    findNegatedName(searched: Callback): string | undefined {
        return [...this.negatedCallbacks].find(([, candidate]) => candidate === searched)?.[0];
    }

    // the message of a code of the rule, which a private method can only find without the entity: one of T would make
    // the set of an entity no set of unknown ones
    private findMessage(code: string): (values: unknown) => M {
        const message: ((values: unknown) => M) | undefined = this.messages.get(code);
        if (message == undefined) {
            throw new Error(`${this.entityName} has no message for the code ${code} of its rule.`);
        }
        return message;
    }
}