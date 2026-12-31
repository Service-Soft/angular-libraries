import { Component, computed, inject, signal, Signal, WritableSignal } from '@angular/core';
import { EntityUtilities, PropertyMetadata, StringOption } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective, ENTITY_ARRAY_FIELD_CONFIG, EntityArrayFieldConfig, EntityArrayFieldUtilities } from '@service-soft/ngx-entity/field-base';
import { INPUT_CONFIG, InputConfig, InputOption, InputValidation } from '@service-soft/ui/input';
import { InputChipsComponent, InputChipsCustomValue } from '@service-soft/ui/input-chips';

import { EntityChipsFieldUtilities, EntityChipsItemMetadata } from './entity-chips-field.utilities';

/**
 * The field of an array of strings or numbers that are typed in: chips, taken with Enter, with the options of strings as
 * suggestions. One whose items can only be chosen, of an enum or restricted to its options, is a multi select. A typed
 * item has to meet the rules of the items, and shows its error until it does. A required array needs an item, and the
 * number of chips has to be within the minItems and maxItems of the array.
 */
@Component({
    selector: 'ngx-entity-chips-field',
    templateUrl: './entity-chips-field.component.html',
    imports: [InputChipsComponent],
    host: { class: 'contents' }
})
export class EntityChipsFieldComponent<T extends object> extends BaseEntityFieldDirective<T, (string | number)[]> {
    private readonly config: InputConfig = inject(INPUT_CONFIG);

    private readonly labels: EntityArrayFieldConfig = inject(ENTITY_ARRAY_FIELD_CONFIG);

    /**
     * What the items of the array say about themselves.
     */
    protected readonly items: Signal<EntityChipsItemMetadata> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'array' || (metadata.items.type !== 'string' && metadata.items.type !== 'number')) {
            throw this.resolveKindError('array');
        }
        return metadata.items;
    });

    /**
     * The text the user types.
     */
    protected readonly query: WritableSignal<string> = signal('');

    /**
     * The strings a loader of the items loaded.
     */
    // only suggestions: what the user typed stays when they change.
    private readonly loadedOptions: Signal<(string | StringOption)[] | undefined> = this.resolveLoadedOptions(
        () => {
            const items: EntityChipsItemMetadata = this.items();
            return items.type === 'string' ? items.loadOptions : undefined;
        },
        () => {
            const items: EntityChipsItemMetadata = this.items();
            return items.type === 'string' ? items.loadOptionsDependsOn : undefined;
        }
    );

    /**
     * The values the input suggests: the loaded or fixed options of strings.
     */
    protected readonly options: Signal<InputOption<string | number>[]> = computed(() => {
        const items: EntityChipsItemMetadata = this.items();
        return EntityUtilities.resolveStringOptions(items.type === 'string' ? this.loadedOptions() ?? items.options ?? [] : []);
    });

    /**
     * Turns a typed text into an item.
     */
    protected readonly customValue: Signal<InputChipsCustomValue<string | number>> = computed(() => {
        const items: EntityChipsItemMetadata = this.items();
        return text => {
            const item: string | number | undefined = EntityChipsFieldUtilities.resolveItem(items, text, this.config);
            return item != undefined && this.isDuplicate(item) ? undefined : item;
        };
    });

    /**
     * The error of the typed text: its rules, or that it is a chip already. Then the error of the number of chips, and
     * the problem of the server.
     * @param value - The chips.
     * @returns The error, or undefined for none.
     */
    // reads the text, so the error follows every keystroke.
    protected readonly validation: InputValidation<(string | number)[]> = value => {
        const items: EntityChipsItemMetadata = this.items();
        const text: string = this.query().trim();
        const metadata: PropertyMetadata<T> = this.property().metadata;
        const count: string | undefined = metadata.type === 'array'
            ? EntityArrayFieldUtilities.resolveCountError(metadata, value.length, this.labels, this.entity(), this.injector, this.parent())
            : undefined;
        if (text === '') {
            return count ?? this.problemValidation()?.();
        }
        const item: string | number | undefined = EntityChipsFieldUtilities.resolveItem(items, text, this.config);
        const duplicate: string | undefined = item != undefined && this.isDuplicate(item) ? this.labels.duplicateError : undefined;
        return EntityChipsFieldUtilities.resolveItemError(items, text, this.config) ?? duplicate ?? count ?? this.problemValidation()?.();
    };

    // chips hold each value once, whatever allowDuplicates says: ui-input-chips doesn't add a value twice, and tells its
    // chips apart by their values. This says why instead of ignoring the Enter.
    private isDuplicate(item: string | number): boolean {
        return (this.value() ?? []).includes(item);
    }
}