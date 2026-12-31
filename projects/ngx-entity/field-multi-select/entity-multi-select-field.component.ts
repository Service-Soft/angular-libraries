import { Component, computed, inject, Signal } from '@angular/core';
import { EntityUtilities, NumberArrayItemMetadata, PropertyMetadata, StringArrayItemMetadata, StringOption } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective, ENTITY_ARRAY_FIELD_CONFIG, EntityArrayFieldConfig, EntityArrayFieldUtilities } from '@service-soft/ngx-entity/field-base';
import { InputOption, InputValidation } from '@service-soft/ui/input';
import { InputMultiSelectComponent } from '@service-soft/ui/input-multi-select';

/**
 * What the items of an array that are chosen from a list say about themselves.
 */
type MultiSelectItemMetadata = StringArrayItemMetadata | NumberArrayItemMetadata;

/**
 * The field of an array of strings or numbers whose items can only be chosen: the members of an enum, or the options of
 * strings with restrictToOptions. A dropdown whose options are chosen and unchosen with a click. A required array needs
 * an item, and the number of chosen ones has to be within the minItems and maxItems of the array.
 */
@Component({
    selector: 'ngx-entity-multi-select-field',
    templateUrl: './entity-multi-select-field.component.html',
    imports: [InputMultiSelectComponent],
    host: { class: 'contents' }
})
export class EntityMultiSelectFieldComponent<T extends object> extends BaseEntityFieldDirective<T, (string | number)[]> {
    private readonly labels: EntityArrayFieldConfig = inject(ENTITY_ARRAY_FIELD_CONFIG);

    /**
     * What the items of the array say about themselves.
     */
    private readonly items: Signal<MultiSelectItemMetadata> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'array' || (metadata.items.type !== 'string' && metadata.items.type !== 'number')) {
            throw this.resolveKindError('array');
        }
        return metadata.items;
    });

    /**
     * The strings a loader of the items loaded.
     */
    private readonly loadedOptions: Signal<(string | StringOption)[] | undefined> = this.resolveLoadedOptions(
        () => {
            const items: MultiSelectItemMetadata = this.items();
            return items.type === 'string' ? items.loadOptions : undefined;
        },
        () => {
            const items: MultiSelectItemMetadata = this.items();
            return items.type === 'string' ? items.loadOptionsDependsOn : undefined;
        },
        (value, options) => {
            const values: string[] = EntityUtilities.resolveStringOptions(options).map(option => option.value);
            return value.filter(item => typeof item === 'string' && values.includes(item));
        }
    );

    /**
     * The values to choose from: the members of an enum, or the loaded or fixed options of strings.
     */
    protected readonly options: Signal<InputOption<string | number>[]> = computed(() => {
        const items: MultiSelectItemMetadata = this.items();
        if (items.enum != undefined) {
            return EntityUtilities.resolveEnumMembers(items.enum, items.enumLabels);
        }
        return EntityUtilities.resolveStringOptions(items.type === 'string' ? this.loadedOptions() ?? items.options ?? [] : []);
    });

    /**
     * Whether the user searches the options by typing, as searchable of the items says.
     */
    protected readonly searchable: Signal<boolean> = computed(() => this.items().searchable ?? false);

    /**
     * The error of the number of chosen options, then the problem of the server.
     * @param value - The chosen options.
     * @returns The error, or undefined for none.
     */
    protected readonly validation: InputValidation<(string | number)[]> = value => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        const count: string | undefined = metadata.type === 'array'
            ? EntityArrayFieldUtilities.resolveCountError(metadata, value.length, this.labels, this.entity(), this.injector, this.parent())
            : undefined;
        return count ?? this.problemValidation()?.();
    };
}