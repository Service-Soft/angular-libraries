import { Component, computed, runInInjectionContext, Signal } from '@angular/core';
import { EntityUtilities, NumberBound, NumberPropertyMetadata, PropertyDescription, PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputNumberComponent, InputNumberStep } from '@service-soft/ui/input-number';

/**
 * The field of a number property, which takes whole numbers only when its format is integer, between its min and max,
 * which may depend on the entity.
 */
@Component({
    selector: 'ngx-entity-number-field',
    templateUrl: './entity-number-field.component.html',
    imports: [InputNumberComponent],
    host: { class: 'contents' }
})
export class EntityNumberFieldComponent<T extends object> extends BaseEntityFieldDirective<T, number> {
    /**
     * What the number property says about itself.
     */
    protected readonly metadata: Signal<NumberPropertyMetadata<T>> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'number') {
            throw this.resolveKindError('number');
        }
        return metadata;
    });

    /**
     * The step of the native input, which may depend on the entity: by default whole numbers for an integer, any number
     * else.
     */
    protected readonly step: Signal<InputNumberStep> = computed(() => {
        return this.resolveBound(this.metadata().step) ?? (this.metadata().format === 'integer' ? 1 : 'any');
    });

    /**
     * The smallest value, which may depend on the entity.
     */
    protected readonly min: Signal<number | undefined> = computed(() => this.resolveBound(this.metadata().min));

    /**
     * The largest value, which may depend on the entity.
     */
    protected readonly max: Signal<number | undefined> = computed(() => this.resolveBound(this.metadata().max));

    /**
     * What the input says while it is empty, for the values of the form, like what an empty value is.
     */
    protected readonly placeholder: Signal<string | undefined> = computed(() => {
        const placeholder: PropertyDescription<T> | undefined = this.metadata().placeholder;
        return placeholder == undefined
            ? undefined
            : EntityUtilities.resolveDescription(placeholder, this.entity(), this.injector, this.parent());
    });

    private resolveBound(bound: NumberBound<T> | undefined): number | undefined {
        return typeof bound === 'function' ? runInInjectionContext(this.injector, () => bound(this.entity(), this.parent())) : bound;
    }
}