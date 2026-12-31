import { Component, computed, linkedSignal, Signal, WritableSignal } from '@angular/core';
import { EntityUtilities, PropertyDescription, PropertyMetadata, StringPropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputTextBadge, InputValidation } from '@service-soft/ui/input';
import { InputStringComponent, InputStringType } from '@service-soft/ui/input-string';

/**
 * The field of a string property on one line, with the native type of its format, like email.
 */
@Component({
    selector: 'ngx-entity-string-field',
    templateUrl: './entity-string-field.component.html',
    imports: [InputStringComponent],
    host: { class: 'contents' }
})
export class EntityStringFieldComponent<T extends object> extends BaseEntityFieldDirective<T, string> {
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

    /**
     * The native type of the input.
     */
    protected readonly type: Signal<InputStringType> = computed(() => {
        const metadata: StringPropertyMetadata<T> = this.metadata();
        if (metadata.password) {
            return 'password';
        }
        switch (metadata.format) {
            case 'email': {
                return 'email';
            }
            case 'phone': {
                return 'tel';
            }
            case 'uuid':
            case undefined: {
                return 'text';
            }
        }
    });

    /**
     * The pattern of the native input, the source of a regex.
     */
    protected readonly pattern: Signal<string | undefined> = computed(() => {
        const regex: RegExp | string | undefined = this.metadata().regex;
        return regex instanceof RegExp ? regex.source : regex;
    });

    /**
     * What the input says while it is empty, for the values of the form.
     */
    protected readonly placeholder: Signal<string | undefined> = computed(() => {
        const placeholder: PropertyDescription<T> | undefined = this.metadata().placeholder;
        return placeholder == undefined
            ? undefined
            : EntityUtilities.resolveDescription(placeholder, this.entity(), this.injector, this.parent());
    });

    /**
     * Takes the text of the input, nothing for an empty one.
     * @param text - The text.
     */
    protected changeText(text: string): void {
        this.value.set(text === '' ? undefined : text);
    }

    /**
     * The rule of the property and the problem of the server, which the input checks the text by.
     * @param text - The text.
     * @returns The error, or undefined for a valid text.
     */
    protected readonly validation: InputValidation<string> = text => this.resolveTextError(text, this.metadata().validate);
}