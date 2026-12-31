import { Component, computed, runInInjectionContext, Signal } from '@angular/core';
import { PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputSliderComponent } from '@service-soft/ui/input-slider';

/**
 * Where a slider starts and ends, and the steps it moves in.
 */
type SliderRange = {
    /**
     * The smallest number.
     */
    min: number,
    /**
     * The largest number.
     */
    max: number,
    /**
     * The steps the number moves in.
     */
    step: number,
    /**
     * Turns the number into the text next to the slider, undefined to show it as it is.
     */
    formatValue: ((value: number) => string) | undefined
};

/**
 * The field of a number property as a slider between its min and max, in the steps of the property. Without them, an
 * integer moves in whole numbers, any other number in hundredths of the range. The text next to it is the one the
 * formatValue of the property makes.
 */
@Component({
    selector: 'ngx-entity-slider-field',
    templateUrl: './entity-slider-field.component.html',
    imports: [InputSliderComponent],
    host: { class: 'contents' }
})
export class EntitySliderFieldComponent<T extends object> extends BaseEntityFieldDirective<T, number> {
    /**
     * The min and max of the slider, which the decorator makes sure a slider has.
     */
    protected readonly range: Signal<SliderRange> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (
            metadata.type !== 'number'
            || typeof metadata.min !== 'number'
            || typeof metadata.max !== 'number'
            || typeof metadata.step === 'function'
        ) {
            throw this.resolveKindError('number');
        }
        // the native default of 1 would leave a slider from 0 to 1 with nothing between its ends.
        const step: number = metadata.step ?? (metadata.format === 'integer' ? 1 : (metadata.max - metadata.min) / 100);
        const format: ((value: number) => string) | undefined = metadata.formatValue;
        return {
            min: metadata.min,
            max: metadata.max,
            step,
            formatValue: format == undefined ? undefined : value => runInInjectionContext(this.injector, () => format(value))
        };
    });
}