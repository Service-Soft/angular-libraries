import { booleanAttribute, computed, Directive, effect, ErrorHandler, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, model, ModelSignal, resource, ResourceRef, runInInjectionContext, Signal, untracked, WritableSignal } from '@angular/core';
import { EntityOptionsLoader, EntityProperty, PropertyMetadata } from '@service-soft/ngx-entity/entity';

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
     * Whether the field needs a value.
     */
    readonly required: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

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
     * The label of the field.
     */
    protected readonly label: Signal<string> = computed(() => this.property().metadata.displayName);

    /**
     * The name of the native field: the key of the property, which is unique in the form. A form draft of ui keeps the
     * fields by it, and a browser fills them in by it.
     */
    protected readonly name: Signal<string> = computed(() => String(this.property().key));

    /**
     * The hint below the field.
     */
    protected readonly hint: Signal<string | undefined> = computed(() => this.property().metadata.description);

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
     * Resolves the options a loader of the property loads, like from the server: once when the field shows, with the
     * values the form has then, in the injection context of the field. An error goes to the ErrorHandler. Call it in a
     * field initializer.
     * @param loader - The loader of the property, undefined for none.
     * @returns The loaded options, undefined while they load or without a loader.
     */
    // the loader is the params, which is the same function for as long as the property is, so it loads once and not
    // with every change of the entity.
    protected resolveLoadedOptions<X>(loader: () => EntityOptionsLoader<T, X> | undefined): Signal<X[] | undefined> {
        // in the injection context of the field, so a loader can inject the service it loads with.
        const injector: Injector = inject(Injector);
        const loaded: ResourceRef<X[] | undefined> = resource({
            params: loader,
            loader: async ({ params }) => await runInInjectionContext(injector, () => params(untracked(() => this.entity())))
        });
        const errorHandler: ErrorHandler = inject(ErrorHandler);
        effect(() => {
            const error: Error | undefined = loaded.error();
            if (error != undefined) {
                errorHandler.handleError(error);
            }
        });
        return computed(() => loaded.hasValue() ? loaded.value() : undefined);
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
}