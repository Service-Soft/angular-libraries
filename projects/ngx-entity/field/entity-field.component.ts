import { booleanAttribute, Component, computed, effect, inject, input, InputSignal, InputSignalWithTransform, inputBinding, model, ModelSignal, reflectComponentType, resource, ResourceRef, Signal, twoWayBinding, Type, untracked, viewChild, ViewContainerRef } from '@angular/core';
import { EntityProperty } from '@service-soft/ngx-entity/entity';

import { EntityFieldLoader, EntityFieldLoaders } from './entity-field-loaders.model';
import { EntityFieldUtilities } from './entity-field.utilities';
import { ENTITY_FIELDS } from './entity-fields.provider';

/**
 * The field of a property of an entity: it loads the component of the kind of the property, see provideEntityFields,
 * and hands it what it takes. Bind the value two-way with [(value)], and the entity with [(entity)] to take the one a
 * field replaces it with.
 */
@Component({
    selector: 'ngx-entity-field',
    templateUrl: './entity-field.component.html',
    host: { class: 'contents' }
})
export class EntityFieldComponent<T extends object> {
    private readonly loaders: EntityFieldLoaders = inject(ENTITY_FIELDS);

    private readonly outlet: Signal<ViewContainerRef> = viewChild.required('outlet', { read: ViewContainerRef });

    /**
     * The property the field shows.
     */
    readonly property: InputSignal<EntityProperty<T>> = input.required<EntityProperty<T>>();

    /**
     * The values of the whole entity, which conditions of the property depend on. The field sets it to replace the
     * entity, like with one the server answered, bind it with [(entity)] to take it.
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
     * of its fields leaves out. Handed to a component of a field that has this input, like the ones extending
     * BaseEntityFieldDirective.
     */
    readonly clearable: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether a checkbox or a switch sits next to inputs with their label above them, so it lines up with their boxes.
     * Handed to a component of a field that has this input, like the one of a boolean.
     */
    readonly alignWithInputs: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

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
    readonly value: ModelSignal<unknown> = model<unknown>();

    /**
     * What loads the component of the field: the one of its kind, or of a custom property.
     */
    private readonly loader: Signal<EntityFieldLoader> = computed(() => {
        return EntityFieldUtilities.resolveLoader(this.property().metadata, this.loaders);
    });

    /**
     * The component of the field, once it is loaded.
     */
    private readonly component: ResourceRef<Type<unknown> | undefined> = resource({
        params: () => this.loader(),
        loader: async ({ params }) => await params()
    });

    constructor() {
        effect(() => {
            const component: Type<unknown> | undefined = this.component.value();
            const outlet: ViewContainerRef = this.outlet();
            if (component == undefined) {
                return;
            }
            // the bindings read the signals from now on, which must not recreate the component on every change.
            untracked(() => {
                outlet.clear();
                // two-way only for a component that can replace the entity, like one extending BaseEntityFieldDirective: a
                // field of its own that only takes the inputs has no entityChange, which a two-way binding requires
                const replacesEntity: boolean = reflectComponentType(component)?.outputs
                    .some(output => output.templateName === 'entityChange') === true;
                // the same for clearable, which a field of its own from before it existed doesn't have, and binding an
                // input a component lacks throws
                const takesClearable: boolean = this.takesInput(component, 'clearable');
                const takesAlignment: boolean = this.takesInput(component, 'alignWithInputs');
                const takesParent: boolean = this.takesInput(component, 'parent');
                outlet.createComponent(component, {
                    bindings: [
                        inputBinding('property', this.property),
                        replacesEntity ? twoWayBinding('entity', this.entity) : inputBinding('entity', this.entity),
                        ...takesParent ? [inputBinding('parent', this.parent)] : [],
                        inputBinding('required', this.required),
                        ...takesClearable ? [inputBinding('clearable', this.clearable)] : [],
                        ...takesAlignment ? [inputBinding('alignWithInputs', this.alignWithInputs)] : [],
                        inputBinding('readonly', this.readonly),
                        inputBinding('problem', this.problem),
                        twoWayBinding('value', this.value)
                    ]
                });
            });
        });
    }

    // whether a component has an input, which a field of its own from before the input existed may lack.
    private takesInput(component: Type<unknown>, name: string): boolean {
        return reflectComponentType(component)?.inputs.some(componentInput => componentInput.templateName === name) === true;
    }
}