import { Component, computed, effect, ErrorHandler, inject, linkedSignal, resource, ResourceRef, runInInjectionContext, Signal, signal, untracked, WritableSignal } from '@angular/core';
import { EntityOptionsSearch, EntityUtilities, PropertyDescription, PropertyMetadata, StringOption, StringPropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { INPUT_CONFIG, InputConfig, InputOption } from '@service-soft/ui/input';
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
 * The search of the options of a string.
 */
type StringSearch<T> = EntityOptionsSearch<T, string | StringOption>;

/**
 * What the options of a string are searched with.
 */
type SearchParams<T> = {
    /**
     * The search of the property.
     */
    search: StringSearch<T>,
    /**
     * What the user typed, without the whitespace around it.
     */
    query: string,
    /**
     * The values of loadOptionsDependsOn, in its order.
     */
    dependencies: unknown[]
};

/**
 * What the chosen option of a string that searches its options is found by.
 */
type ChosenOptionSource = {
    /**
     * The value.
     */
    value: EntitySelectValue | undefined,
    /**
     * The options found last.
     */
    found: StringOption[]
};

// how long the field waits after a keystroke before it searches, so typing a word searches once.
const SEARCH_DELAY: number = 300;

/**
 * The field of a string or number property with an enum, of a number property with options, of a string or an object
 * property with its display style 'dropdown', of a string with its display style 'autocomplete' restricted to its
 * options, or of a string with searchOptions: a select of the values of the enum, the texts, the numbers or the objects,
 * which the last two search by typing, in the options or with searchOptions. A member of an enum shows its label, else a string enum its value and a number enum the name of the member, a
 * text, a number or an object the label of its option, a plain text itself.
 */
@Component({
    selector: 'ngx-entity-select-field',
    templateUrl: './entity-select-field.component.html',
    imports: [InputSelectComponent],
    host: { class: 'contents' }
})
export class EntitySelectFieldComponent<T extends object> extends BaseEntityFieldDirective<T, EntitySelectValue> {
    /**
     * What the select says while it is empty, the placeholder of a string or a number, for the values of the form.
     */
    protected readonly placeholder: Signal<string | undefined> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        const text: PropertyDescription<T> | undefined = metadata.type === 'string' || metadata.type === 'number'
            ? metadata.placeholder
            : undefined;
        return text == undefined ? undefined : EntityUtilities.resolveDescription(text, this.entity(), this.injector, this.parent());
    });

    /**
     * Whether the user types to search the options: for an autocomplete restricted to its options, else as the inputs of
     * the app say.
     */
    protected readonly searchable: Signal<boolean> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        return this.inputConfig.searchable
            || (metadata.type === 'string' && (metadata.displayStyle === 'autocomplete' || metadata.searchOptions != undefined));
    });

    /**
     * What the user typed, which a string with searchOptions searches its options by.
     */
    protected readonly query: WritableSignal<string> = signal('');

    private readonly inputConfig: InputConfig = inject(INPUT_CONFIG);

    /**
     * The options a loader of a number or object property loaded.
     */
    private readonly loadedOptions: Signal<SelectOption[] | undefined> = this.resolveLoadedOptions<SelectOption>(
        () => {
            const metadata: PropertyMetadata<T> = this.property().metadata;
            return metadata.type === 'object' || metadata.type === 'number' ? metadata.loadOptions : undefined;
        },
        () => {
            const metadata: PropertyMetadata<T> = this.property().metadata;
            return metadata.type === 'object' || metadata.type === 'number' ? metadata.loadOptionsDependsOn : undefined;
        },
        (value, options) => options.some(option => EntityUtilities.isEqual(option.value, value)) ? value : undefined
    );

    /**
     * The options a loader of a string property loaded.
     */
    // the values the search depends on, the same for as long as they are equal, not with every change of the entity.
    private readonly dependencies: Signal<unknown[]> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        const entity: Partial<T> = this.entity();
        return (metadata.type === 'string' ? metadata.loadOptionsDependsOn ?? [] : []).map(key => Reflect.get(entity, key));
    }, { equal: (a, b) => EntityUtilities.isEqual(a, b) });

    // in the injection context of the field, so a search can inject the service it searches with. The values of the
    // form are the ones it has when the search runs, not a new search for each of their changes.
    private readonly searched: ResourceRef<StringOption[] | undefined> = resource({
        params: (): SearchParams<T> | undefined => {
            const metadata: PropertyMetadata<T> = this.property().metadata;
            const search: StringSearch<T> | undefined = metadata.type === 'string' ? metadata.searchOptions : undefined;
            return search == undefined ? undefined : { search, query: this.query().trim(), dependencies: this.dependencies() };
        },
        loader: async ({ params, abortSignal }) => {
            await new Promise(resolve => setTimeout(resolve, SEARCH_DELAY));
            if (abortSignal.aborted) {
                return [];
            }
            const entity: Partial<T> = untracked(() => this.entity());
            const parent: object | undefined = untracked(() => this.parent());
            const search: () => Promise<(string | StringOption)[]> = async () => await params.search(params.query, entity, parent);
            return EntityUtilities.resolveStringOptions(await runInInjectionContext(this.injector, search));
        }
    });

    // the options found last, which stay while the next search runs, so the list doesn't close while the user types.
    private readonly foundOptions: Signal<StringOption[]> = linkedSignal<StringOption[] | undefined, StringOption[]>({
        source: () => this.searched.hasValue() ? this.searched.value() : undefined,
        computation: (found, previous) => found ?? previous?.value ?? []
    });

    // the chosen option, so its label shows while a later search finds others, until another one is chosen. Choosing
    // ends the search before the value arrives, so it is found among the options found last.
    private readonly chosenOption: Signal<StringOption | undefined> = linkedSignal<ChosenOptionSource, StringOption | undefined>({
        source: () => ({ value: this.value(), found: this.foundOptions() }),
        computation: ({ value, found }, previous) => {
            const kept: StringOption | undefined = previous?.value;
            return found.find(option => option.value === value) ?? (kept?.value === value ? kept : undefined);
        }
    });

    private readonly loadedStringOptions: Signal<(string | StringOption)[] | undefined> = this.resolveLoadedOptions(
        () => {
            const metadata: PropertyMetadata<T> = this.property().metadata;
            return metadata.type === 'string' ? metadata.loadOptions : undefined;
        },
        () => {
            const metadata: PropertyMetadata<T> = this.property().metadata;
            return metadata.type === 'string' ? metadata.loadOptionsDependsOn : undefined;
        },
        (value, options) => EntityUtilities.resolveStringOptions(options).some(option => option.value === value) ? value : undefined
    );

    /**
     * The options of the select: the members of the enum, else the loaded or fixed options of a number or an object.
     */
    protected readonly options: Signal<InputOption<EntitySelectValue>[]> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if ((metadata.type === 'string' || metadata.type === 'number') && metadata.enum != undefined) {
            return EntityUtilities.resolveEnumMembers(metadata.enum, metadata.enumLabels);
        }
        if (metadata.type === 'string' && metadata.searchOptions != undefined) {
            const chosen: StringOption | undefined = this.chosenOption();
            const found: StringOption[] = this.foundOptions();
            return chosen == undefined || found.some(option => option.value === chosen.value) ? found : [chosen, ...found];
        }
        if (metadata.type === 'string') {
            const given: StringPropertyMetadata<T>['options'] = metadata.options;
            const options: (string | StringOption)[] | undefined = typeof given === 'function'
                ? runInInjectionContext(this.injector, () => given(this.entity(), this.parent()))
                : given;
            return EntityUtilities.resolveStringOptions(this.loadedStringOptions() ?? options ?? []);
        }
        if (metadata.type !== 'number' && metadata.type !== 'object') {
            throw this.resolveKindError('string');
        }
        const given: SelectOption[] | ((entity: Partial<T>, parent?: object) => SelectOption[]) | undefined = metadata.options;
        const options: SelectOption[] | undefined = typeof given === 'function'
            ? runInInjectionContext(this.injector, () => given(this.entity(), this.parent()))
            : given;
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

    constructor() {
        super();
        // what couldn't be searched goes where every other error goes, like a dialog of ngx-error-handling.
        const errorHandler: ErrorHandler = inject(ErrorHandler);
        effect(() => {
            const error: Error | undefined = this.searched.error();
            if (error != undefined) {
                errorHandler.handleError(error);
            }
        });
        // a value found for other values of loadOptionsDependsOn, like an invoice once the user matches with an expense,
        // is cleared once they change, not when the field shows.
        let previous: unknown[] | undefined;
        effect(() => {
            const dependencies: unknown[] = this.dependencies();
            const changed: boolean = previous != undefined;
            previous = dependencies;
            untracked(() => {
                const metadata: PropertyMetadata<T> = this.property().metadata;
                if (changed && metadata.type === 'string' && metadata.searchOptions != undefined && this.value() != undefined) {
                    this.value.set(undefined);
                }
            });
        });
    }
}