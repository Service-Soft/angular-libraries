import { Component, computed, inject, linkedSignal, Signal, WritableSignal } from '@angular/core';
import { PropertyMetadata, StringPropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { INPUT_CONFIG, InputConfig, InputTextBadge, InputValidation } from '@service-soft/ui/input';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';

/**
 * The field of a string property with several lines, for a longer text like a description.
 */
@Component({
    selector: 'ngx-entity-textarea-field',
    templateUrl: './entity-textarea-field.component.html',
    imports: [InputTextareaComponent],
    host: { class: 'contents' }
})
export class EntityTextareaFieldComponent<T extends object> extends BaseEntityFieldDirective<T, string> {
    /**
     * What the string property says about itself.
     */
    protected readonly metadata: Signal<StringPropertyMetadata<T>> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'string') {
            throw this.resolveKindError('string');
        }
        return metadata;
    });

    /**
     * The placeholders of personal data in the text, which show as badges that are only deleted as a whole. They move
     * with the text as the user edits it.
     */
    protected readonly badges: WritableSignal<InputTextBadge[]> = linkedSignal(() => this.personalDataPlaceholders()[this.name()] ?? []);

    private readonly inputConfig: InputConfig = inject(INPUT_CONFIG);

    /**
     * How many lines the field shows at least: rows of the property, else the textareaRows of the inputs.
     */
    protected readonly rows: Signal<number> = computed(() => this.metadata().rows ?? this.inputConfig.textareaRows);

    /**
     * The rule of the property and the problem of the server, which the input checks the text by.
     * @param text - The text.
     * @returns The error, or undefined for a valid text.
     */
    protected readonly validation: InputValidation<string> = text => this.resolveTextError(text, this.metadata().validate);

    /**
     * Takes the text of the input, nothing for an empty one.
     * @param text - The text.
     */
    protected changeText(text: string): void {
        this.value.set(text === '' ? undefined : text);
    }
}