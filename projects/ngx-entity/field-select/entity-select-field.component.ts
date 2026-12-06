import { Component, computed, Signal } from '@angular/core';
import { EntityUtilities, PropertyMetadata, StringOption } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';

/**
 * The value of a select: a member of an enum, one of the options of a string or a number, or one of the objects of an
 * object property.
 */
export type EntitySelectValue = string | number | object;

/**
 * An option of a number or an object property, which the property gives itself, unlike the members of an enum.
 */
type SelectOption = InputOption<number | object>;

/**
 * The field of a string or number property with an enum, of a number property with options, or of a string or an
 * object property with its display style 'dropdown': a select of the values of the enum, the texts, the numbers or the
 * objects. A member of an enum shows its label, else a string enum its value and a number enum the name of the member,
 * a text, a number or an object the label of its option, a plain text itself.
 */
@Component({
    selector: 'ngx-entity-select-field',
    templateUrl: './entity-select-field.component.html',
    imports: [InputSelectComponent],
    host: { class: 'contents' }
})
export class EntitySelectFieldComponent<T extends object> extends BaseEntityFieldDirective<T, EntitySelectValue> {
    /**
     * The options a loader of a number or object property loaded.
     */
    private readonly loadedOptions: Signal<SelectOption[] | undefined> = this.resolveLoadedOptions<SelectOption>(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        return metadata.type === 'object' || metadata.type === 'number' ? metadata.loadOptions : undefined;
    });

    /**
     * The options a loader of a string property loaded.
     */
    private readonly loadedStringOptions: Signal<(string | StringOption)[] | undefined> = this.resolveLoadedOptions(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        return metadata.type === 'string' ? metadata.loadOptions : undefined;
    });

    /**
     * The options of the select: the members of the enum, else the loaded or fixed options of a number or an object.
     */
    protected readonly options: Signal<InputOption<EntitySelectValue>[]> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if ((metadata.type === 'string' || metadata.type === 'number') && metadata.enum != undefined) {
            return EntityUtilities.resolveEnumMembers(metadata.enum, metadata.enumLabels);
        }
        if (metadata.type === 'string') {
            const options: (string | StringOption)[] | undefined = typeof metadata.options === 'function'
                ? metadata.options(this.entity())
                : metadata.options;
            return EntityUtilities.resolveStringOptions(this.loadedStringOptions() ?? options ?? []);
        }
        if (metadata.type !== 'number' && metadata.type !== 'object') {
            throw this.resolveKindError('string');
        }
        const options: SelectOption[] | undefined = typeof metadata.options === 'function'
            ? metadata.options(this.entity())
            : metadata.options;
        return this.loadedOptions() ?? options ?? [];
    });

    /**
     * The value as the select knows it: the option equal to it, since the select compares by identity and an object
     * from the server is a copy.
     */
    protected readonly selectedValue: Signal<EntitySelectValue | undefined> = computed(() => {
        const value: EntitySelectValue | undefined = this.value();
        return this.options().find(option => EntityUtilities.isEqual(option.value, value))?.value ?? value;
    });
}