import { Component, computed, Signal } from '@angular/core';
import { EntityUtilities, NumberPropertyMetadata, PropertyMetadata, StringPropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputCardsAppearance } from '@service-soft/ui/input';
import { InputCardOption, InputCardsComponent } from '@service-soft/ui/input-cards';

/**
 * The field of a string or number property with an enum and the display style 'segmented' or 'cards': its members as
 * one row of segments or as cards to choose one of. A member shows its label, else a string enum its value and a number
 * enum the name of the member.
 */
@Component({
    selector: 'ngx-entity-cards-field',
    templateUrl: './entity-cards-field.component.html',
    imports: [InputCardsComponent],
    host: { class: 'contents' }
})
export class EntityCardsFieldComponent<T extends object> extends BaseEntityFieldDirective<T, string | number> {
    /**
     * What the string or number property says about itself.
     */
    protected readonly metadata: Signal<StringPropertyMetadata<T> | NumberPropertyMetadata<T>> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'string' && metadata.type !== 'number') {
            throw this.resolveKindError('string');
        }
        return metadata;
    });

    /**
     * Whether the members are one row of segments or cards.
     */
    protected readonly appearance: Signal<InputCardsAppearance> = computed(() => {
        return this.metadata().displayStyle === 'segmented' ? 'segmented' : 'cards';
    });

    /**
     * The members of the enum to choose from.
     */
    protected readonly options: Signal<InputCardOption<string | number>[]> = computed(() => {
        const metadata: StringPropertyMetadata<T> | NumberPropertyMetadata<T> = this.metadata();
        return EntityUtilities.resolveEnumMembers(metadata.enum ?? {}, metadata.enumLabels);
    });
}