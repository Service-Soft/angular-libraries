import { booleanAttribute, Component, computed, inject, input, InputSignalWithTransform, Signal } from '@angular/core';
import { BooleanPropertyMetadata, EntityUtilities, PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { INPUT_CONFIG, InputBooleanAppearance, InputConfig, InputOption, InputValidation } from '@service-soft/ui/input';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { InputSelectComponent } from '@service-soft/ui/input-select';

import { EntityBooleanFieldConfig } from './entity-boolean-field-config.model';
import { ENTITY_BOOLEAN_FIELD_CONFIG } from './entity-boolean-field-config.provider';

/**
 * The field of a boolean property, a checkbox, a switch or a select of two labelled answers. It has to be true when the
 * property says it must be checked.
 */
@Component({
    selector: 'ngx-entity-boolean-field',
    templateUrl: './entity-boolean-field.component.html',
    imports: [InputBooleanComponent, InputSelectComponent],
    host: { class: 'contents' }
})
export class EntityBooleanFieldComponent<T extends object> extends BaseEntityFieldDirective<T, boolean> {
    private readonly config: InputConfig = inject(INPUT_CONFIG);

    private readonly labels: EntityBooleanFieldConfig = inject(ENTITY_BOOLEAN_FIELD_CONFIG);

    /**
     * Whether a checkbox or a switch sits next to inputs with their label above them, as the form says, so it keeps the
     * space of such a label and lines up with their boxes.
     */
    readonly alignWithInputs: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * What the boolean property says about itself.
     */
    protected readonly metadata: Signal<BooleanPropertyMetadata<T>> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'boolean') {
            throw this.resolveKindError('boolean');
        }
        return metadata;
    });

    /**
     * Whether the user has to check it. Required alone only means that the property is sent, which it always is.
     */
    protected readonly mustBeChecked: Signal<boolean> = computed(() => {
        return EntityUtilities.resolveCondition(this.metadata().mustBeChecked, this.entity(), this.injector, this.parent());
    });

    /**
     * A checkbox or a switch, by the property, or else by what the inputs of the app use. Undefined for a select.
     */
    protected readonly appearance: Signal<InputBooleanAppearance | undefined> = computed(() => {
        const displayStyle: BooleanPropertyMetadata<T>['displayStyle'] = this.metadata().displayStyle;
        return displayStyle === 'dropdown' ? undefined : displayStyle ?? this.config.booleanAppearance;
    });

    /**
     * The two answers of a select, named by the property or by the config of the field.
     */
    protected readonly options: Signal<InputOption<boolean>[]> = computed(() => {
        const { trueLabel, falseLabel } = this.metadata();
        return [
            { label: trueLabel ?? this.labels.trueLabel, value: true },
            { label: falseLabel ?? this.labels.falseLabel, value: false }
        ];
    });

    /**
     * The error of a select that has to be true while it isn't, then the problem of the server. A checkbox checks
     * required itself.
     * @param value - The answer of the select.
     * @returns The error, or undefined when there is none.
     */
    protected readonly selectValidation: InputValidation<boolean | undefined> = value => {
        return this.mustBeChecked() && value !== true ? this.config.errorMessages.valueMissing : this.problemValidation()?.();
    };
}