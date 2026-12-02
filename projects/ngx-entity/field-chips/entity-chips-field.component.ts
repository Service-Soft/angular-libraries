import { Component, computed, inject, signal, Signal, WritableSignal } from '@angular/core';
import { EntityUtilities, PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective, ENTITY_ARRAY_FIELD_CONFIG, EntityArrayFieldConfig } from '@service-soft/ngx-entity/field-base';
import { INPUT_CONFIG, InputConfig, InputOption, InputValidation } from '@service-soft/ui/input';
import { InputChipsComponent, InputChipsCustomValue } from '@service-soft/ui/input-chips';

import { EntityChipsFieldUtilities, EntityChipsItemMetadata } from './entity-chips-field.utilities';

/**
 * The field of an array of strings or numbers: chips, chosen from the values of an enum or from options, or typed in and
 * taken with Enter, unless the items are restricted to the options. A typed item has to meet the rules of the items,
 * and shows its error until it does. A required array needs an item.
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
    private readonly loadedOptions: Signal<string[] | undefined> = this.resolveLoadedOptions(() => {
        const items: EntityChipsItemMetadata = this.items();
        return items.type === 'string' ? items.loadOptions : undefined;
    });

    /**
     * The values to choose from: the members of an enum, or the loaded or fixed options of strings.
     */
    protected readonly options: Signal<InputOption<string | number>[]> = computed(() => {
        const items: EntityChipsItemMetadata = this.items();
        if (items.enum != undefined) {
            return EntityUtilities.resolveEnumMembers(items.enum, items.enumLabels);
        }
        const options: string[] = items.type === 'string' ? this.loadedOptions() ?? items.options ?? [] : [];
        return options.map(option => ({ label: option, value: option }));
    });

    /**
     * Turns a typed text into an item, unless only the enum or the options can be chosen.
     */
    protected readonly customValue: Signal<InputChipsCustomValue<string | number> | undefined> = computed(() => {
        const items: EntityChipsItemMetadata = this.items();
        const onlyOptions: boolean = items.enum != undefined || (items.type === 'string' && items.restrictToOptions);
        if (onlyOptions) {
            return undefined;
        }
        return text => {
            const item: string | number | undefined = EntityChipsFieldUtilities.resolveItem(items, text, this.config);
            return item != undefined && this.isDuplicate(item) ? undefined : item;
        };
    });

    /**
     * The error of the typed text: its rules, or that it is a chip already. Then the problem of the server.
     */
    // reads the text, so the error follows every keystroke.
    protected readonly validation: InputValidation<(string | number)[]> = () => {
        const items: EntityChipsItemMetadata = this.items();
        const text: string = this.query().trim();
        if (this.customValue() == undefined || text === '') {
            return this.problemValidation()?.();
        }
        const item: string | number | undefined = EntityChipsFieldUtilities.resolveItem(items, text, this.config);
        const duplicate: string | undefined = item != undefined && this.isDuplicate(item) ? this.labels.duplicateError : undefined;
        return EntityChipsFieldUtilities.resolveItemError(items, text, this.config) ?? duplicate ?? this.problemValidation()?.();
    };

    // chips hold each value once, whatever allowDuplicates says: ui-input-chips doesn't add a value twice, and tells its
    // chips apart by their values. This says why instead of ignoring the Enter.
    private isDuplicate(item: string | number): boolean {
        return (this.value() ?? []).includes(item);
    }
}