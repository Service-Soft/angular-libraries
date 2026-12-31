import { booleanAttribute, computed, Directive, effect, ErrorHandler, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, model, ModelSignal, resource, ResourceRef, runInInjectionContext, Signal, untracked, WritableSignal } from '@angular/core';
import { EntityOptionsLoader, EntityProperty, EntityUtilities, PropertyDescription, PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { PERSONAL_DATA_PLACEHOLDERS_KEY, PersonalDataPlaceholders } from 'zibri-contract';

import { LoadedOptionsParams } from './loaded-options-params.model';

// what an entity without placeholders has, the same object each time.
const NO_PERSONAL_DATA_PLACEHOLDERS: PersonalDataPlaceholders = {};

/**
 * Validates that a value is placeholders of personal data, json of the server, which an entity may not have, like one of
 * another server.
 * @param value - The value.
 * @returns Whether it is.
 */
function validatePersonalDataPlaceholders(value: unknown): value is PersonalDataPlaceholders {
    return typeof value === 'object' && value != undefined && Object.values(value).every(placeholders => Array.isArray(placeholders));
}

/**
 * What every field of an entity form takes, which ngx-entity-field hands to the component of the kind of the property.
 * Extend it for a field of your own, and give it to provideEntityFields. The value is bound two-way, and so is the
 * entity, which a field sets to hand the form a whole new one.
 */
@Directive()
export abstract class BaseEntityFieldDirective<T extends object, V> {
    /**
     * The property the field shows.
     */
    readonly property: InputSignal<EntityProperty<T>> = input.required<EntityProperty<T>>();

    /**
     * The values of the whole entity, which conditions of the property depend on, or of the object the property is in.
     * Set it to replace the entity with one the server answered, like after undoing a change set: the form shows its
     * values in every field and takes it as saved, so it has no unsaved changes, and saving sends only what the user
     * changes after it. Only a field of the entity itself replaces it, not one of an object in it.
     */
    readonly entity: ModelSignal<Partial<T>> = model.required<Partial<T>>();

    /**
     * The values of the entity an array is in, for a field of one of its objects that show as rows, which the callbacks
     * of the property get as their second argument. Undefined for any other field.
     */
    readonly parent: InputSignal<object | undefined> = input<object>();

    /**
     * Whether the field needs a value.
     */
    readonly required: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether the user may empty the field although it needs a value, like one of an optional object, which emptying all
     * of its fields leaves out. A field whose input can't be emptied otherwise, like a select, offers to then.
     */
    readonly clearable: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether the field shows its value without letting the user change it.
     */
    readonly readonly: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * What the server said is wrong with the value, which shows as the error of the field until the value changes.
     */
    readonly problem: InputSignal<string | undefined> = input<string>();

    /**
     * The value. The user changes it, bind it with [(value)].
     */
    readonly value: ModelSignal<V | undefined> = model<V>();

    /**
     * The injector of the field, which the functions of the property run in, like one that resolves its label.
     */
    protected readonly injector: Injector = inject(Injector);

    /**
     * The label of the field.
     */
    protected readonly label: Signal<string> = computed(() => {
        return EntityUtilities.resolveText(this.property().metadata.displayName, this.injector);
    });

    /**
     * The name of the native field: the key of the property, which is unique in the form. A form draft of ui keeps the
     * fields by it, and a browser fills them in by it.
     */
    protected readonly name: Signal<string> = computed(() => String(this.property().key));

    /**
     * The placeholders of personal data the server answered the entity with, under `personalDataPlaceholders`: where
     * its texts hold a pseudonym or a `[redacted]` in place of what the user may not read. The same object while the
     * user edits the entity, a new one with an entity the server answered. Empty for an entity without.
     */
    protected readonly personalDataPlaceholders: Signal<PersonalDataPlaceholders> = computed(() => {
        const placeholders: unknown = Reflect.get(this.entity(), PERSONAL_DATA_PLACEHOLDERS_KEY);
        return validatePersonalDataPlaceholders(placeholders) ? placeholders : NO_PERSONAL_DATA_PLACEHOLDERS;
    });

    /**
     * The hint below the field.
     */
    protected readonly hint: Signal<string | undefined> = computed(() => {
        const description: PropertyDescription<T> | undefined = this.property().metadata.description;
        // an empty one is none, like the description of a function that has nothing to say for these values, which the
        // input would otherwise be described by without showing it
        const text: string | undefined = description == undefined
            ? undefined
            : EntityUtilities.resolveDescription(description, this.entity(), this.injector, this.parent());
        return text === '' ? undefined : text;
    });

    /**
     * The check that makes the problem of the server the error of the input, while there is one.
     */
    protected readonly problemValidation: Signal<(() => string) | undefined> = computed(() => {
        const problem: string | undefined = this.problem();
        return problem == undefined ? undefined : () => problem;
    });

    /**
     * Whether the input shows its error: right away when the server found a problem, else once the user left it.
     */
    // keeps true once the input showed its error, so an error the user already saw doesn't hide when the problem goes.
    protected readonly showError: WritableSignal<boolean> = linkedSignal<string | undefined, boolean>({
        source: this.problem,
        computation: (problem, previous) => problem != undefined || (previous?.value ?? false)
    });

    /**
     * Resolves the options a loader of the property loads, like from the server: when the field shows, with the values
     * the form has then, and again when one of the values it depends on changes, or a signal the loader read before it
     * awaited anything, in the injection context of the field. An error goes to the ErrorHandler. Call it in a field
     * initializer.
     * @param loader - The loader of the property, undefined for none.
     * @param dependsOn - The keys of the values whose change loads them again, like loadOptionsDependsOn.
     * @param retain - For a field whose value is one of its options: what of the value the options loaded again still
     * offer, undefined for nothing. Not called for the first ones, which keep a value the server has, offered or not.
     * @returns The loaded options, undefined while they load or without a loader.
     */
    protected resolveLoadedOptions<X>(
        loader: () => EntityOptionsLoader<T, X> | undefined,
        dependsOn: () => string[] | undefined,
        retain?: (value: V, options: X[]) => V | undefined
    ): Signal<X[] | undefined> {
        // in the injection context of the field, so a loader can inject the service it loads with.
        const injector: Injector = inject(Injector);
        // the same params, and no load, for as long as the loader and the values it depends on are the same, not with
        // every change of the entity. The loader is the same function for as long as the property is.
        const params: Signal<LoadedOptionsParams<T, X> | undefined> = computed(() => {
            const load: EntityOptionsLoader<T, X> | undefined = loader();
            const entity: Partial<T> = this.entity();
            return load == undefined ? undefined : { load, dependencies: (dependsOn() ?? []).map(key => Reflect.get(entity, key)) };
        }, { equal: (a, b) => a?.load === b?.load && EntityUtilities.isEqual(a?.dependencies, b?.dependencies) });
        // started where signals are tracked, so the ones the loader reads before it awaits anything, like the tasks of a
        // board a service holds, load the options again when they change.
        const loading: Signal<Promise<X[]> | undefined> = computed(() => {
            const current: LoadedOptionsParams<T, X> | undefined = params();
            if (current == undefined) {
                return undefined;
            }
            const entity: Partial<T> = untracked(() => this.entity());
            const parent: object | undefined = untracked(() => this.parent());
            return runInInjectionContext(injector, () => current.load(entity, parent));
        });
        const loaded: ResourceRef<X[] | undefined> = resource({
            params: loading,
            loader: async ({ params: promise }) => await promise
        });
        const errorHandler: ErrorHandler = inject(ErrorHandler);
        effect(() => {
            const error: Error | undefined = loaded.error();
            if (error != undefined) {
                errorHandler.handleError(error);
            }
        });
        if (retain != undefined) {
            this.retainOffered(loaded, params, retain);
        }
        return computed(() => loaded.hasValue() ? loaded.value() : undefined);
    }

    /**
     * Resolves the error of a text the user typed: what the rule of the property says of a text that isn't empty, in
     * the injection context of the field, else the problem the server found.
     * @param text - The text.
     * @param validate - The rule of the property, like `validate` of a string.
     * @returns The error, or undefined for a valid text.
     */
    protected resolveTextError(
        text: string,
        validate: ((text: string, entity: Partial<T>, parent?: object) => string | undefined) | undefined
    ): string | undefined {
        const error: string | undefined = text === '' || validate == undefined
            ? undefined
            : runInInjectionContext(this.injector, () => validate(text, this.entity(), this.parent()));
        return error ?? this.problemValidation()?.();
    }

    /**
     * Resolves the error for a property of a kind the field doesn't show, like a date given to a string field.
     * @param type - The type of property the field shows.
     * @returns The error to throw.
     */
    protected resolveKindError(type: PropertyMetadata<T>['type']): Error {
        const property: EntityProperty<T> = this.property();
        return new Error(`The ${type} field got the ${property.metadata.type} property "${property.key}".`);
    }

    // once options loaded for other values than the first ones come, drops what the value holds that they don't offer.
    private retainOffered<X>(
        loaded: ResourceRef<X[] | undefined>,
        params: Signal<LoadedOptionsParams<T, X> | undefined>,
        retain: (value: V, options: X[]) => V | undefined
    ): void {
        let handled: LoadedOptionsParams<T, X> | undefined;
        effect(() => {
            if (loaded.status() !== 'resolved') {
                return;
            }
            const options: X[] = loaded.value() ?? [];
            untracked(() => {
                const current: LoadedOptionsParams<T, X> | undefined = params();
                const reloaded: boolean = handled != undefined && current !== handled;
                handled = current;
                const value: V | undefined = this.value();
                if (!reloaded || value == undefined) {
                    return;
                }
                const retained: V | undefined = retain(value, options);
                if (!EntityUtilities.isEqual(retained, value)) {
                    this.value.set(retained);
                }
            });
        });
    }
}