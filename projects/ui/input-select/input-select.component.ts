import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { Component, computed, input, InputSignal, model, ModelSignal, output, OutputEmitterRef, Signal } from '@angular/core';
import { faChevronDown } from '@fortawesome/free-solid-svg-icons/faChevronDown';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { INPUT_OPTION_CLASSES, INPUT_POPUP_CLASSES, InputFieldComponent, InputOption, InputOptionTextComponent, InputPopupDirective, InputSize, InputValidityError } from '@service-soft/ui/input';

import { BaseSelectDirective } from './base-select.directive';
import { InputSelectAction } from './input-select-action.model';

/**
 * The value the listbox knows the action by, which is never one of an option.
 */
const ACTION: unique symbol = Symbol('action');

// over the options that scroll below it, up to the edges of the list, whose padding it takes itself.
const ACTION_AREA_CLASSES: string = 'sticky -bottom-1 z-1 -mx-1 -mb-1 border-t border-outline-variant bg-surface p-1 first:border-t-0';

// an option the arrow keys move to doesn't stop behind the action.
const POPUP_CLASSES: Record<'withAction' | 'withoutAction', string> = {
    withAction: `${INPUT_POPUP_CLASSES} scroll-pb-14`,
    withoutAction: INPUT_POPUP_CLASSES
};

// A div has no disabled state of its own, the combobox sets aria-disabled, and a read only one can't be opened. A group,
// so the chevron can follow aria-expanded.
const COMBOBOX_CLASSES: string = `
    group relative flex cursor-pointer items-center
    aria-disabled:pointer-events-none aria-disabled:opacity-50
    aria-readonly:cursor-default
`;

// room for the chevron at the end: the padding of the size on both sides of it, so a small select stays small.
const COMBOBOX_SIZE_CLASSES: Record<InputSize, string> = {
    sm: 'pe-8',
    md: 'pe-10',
    lg: 'pe-12'
};

const CHOSEN_LABEL_CLASSES: Record<'chosen' | 'placeholder', string> = {
    chosen: 'truncate',
    placeholder: 'truncate text-on-surface-variant'
};

// points up while the list is open. Turning is movement, so it only animates with motion-safe.
const CHEVRON_CLASSES: Record<InputSize, string> = {
    sm: `
        pointer-events-none absolute inset-y-0 end-2.5 flex items-center text-on-surface-variant
        group-aria-expanded:rotate-180
        motion-safe:transition-transform
    `,
    md: `
        pointer-events-none absolute inset-y-0 end-3 flex items-center text-on-surface-variant
        group-aria-expanded:rotate-180
        motion-safe:transition-transform
    `,
    lg: `
        pointer-events-none absolute inset-y-0 end-4 flex items-center text-on-surface-variant
        group-aria-expanded:rotate-180
        motion-safe:transition-transform
    `
};
/**
 * A select to choose one of several options, like a country, a status or an account, with its label, hint and
 * validation error. Bind its value two-way with [(value)], which is undefined while nothing is chosen. The options can
 * hold any value, like an enum or an object, compared by identity. A searchable one is typed in, which filters the
 * options by their labels, for a long list; bind [(query)] to load the options that fit the text from a backend. A
 * native select underneath is what the browser validates, submits and autofills, so a form only submits when it is
 * valid. The error shows once the user left it or tried to submit its form, or when showValidationError is set to true.
 * Unset inputs fall back to the values provided with provideInputConfig.
 */
@Component({
    selector: 'ui-input-select',
    templateUrl: './input-select.component.html',
    imports: [Combobox, ComboboxPopup, ComboboxWidget, IconComponent, InputFieldComponent, InputOptionTextComponent, InputPopupDirective, Listbox, Option],
    host: {
        class: 'flex flex-col'
    }
})
export class InputSelectComponent<T> extends BaseSelectDirective<T | undefined, T> {
    /**
     * The value of the chosen option, undefined while none is.
     */
    readonly value: ModelSignal<T | undefined> = model<T>();

    /**
     * Whether the list has an empty option that chooses none again. By default only an optional select has one; false
     * for one that always has a value without being required, like yes or no.
     */
    readonly clearable: InputSignal<boolean | undefined> = input<boolean>();

    /**
     * Something else the user can do instead of choosing an option, like adding the one that is missing: the last entry of
     * the list, which stays visible while they scroll and search, also when no option fits. None by default.
     */
    readonly action: InputSignal<InputSelectAction | undefined> = input<InputSelectAction>();

    /**
     * Emits when the user chose the action. The value stays as it is.
     */
    readonly actionChosen: OutputEmitterRef<void> = output();

    /**
     * Whether the list has the empty option.
     */
    protected readonly hasEmptyOption: Signal<boolean> = computed(() => this.clearable() ?? !this.required());

    /**
     * Whether the list shows the empty option: while it has one and the user doesn't search for an option.
     */
    protected readonly showsEmptyOption: Signal<boolean> = computed(() => {
        return this.hasEmptyOption() && (!this.searching() || this.query().trim() === '');
    });

    /**
     * The index of the chosen option, -1 for none.
     */
    protected readonly selectedIndex: Signal<number> = computed(() => {
        const value: T | undefined = this.value();
        return this.options().findIndex(option => option.value === value);
    });

    /**
     * The label of the chosen option, undefined while none is.
     */
    protected readonly chosenLabel: Signal<string | undefined> = computed(() => this.options()[this.selectedIndex()]?.label);

    /**
     * The tailwind classes of the label of the chosen option, or of the placeholder.
     */
    protected readonly chosenLabelClasses: Signal<string> = computed(
        () => CHOSEN_LABEL_CLASSES[this.chosenLabel() == undefined ? 'placeholder' : 'chosen']
    );

    /**
     * The chosen values, as the listbox takes them. The empty option of an optional select is chosen while nothing else is.
     */
    // only the shown ones: the listbox drops a value that has no option, like the chosen one a search filtered out, and
    // would empty the select with it.
    protected readonly selectedValues: Signal<(T | undefined)[]> = computed(() => {
        const value: T | undefined = this.value();
        if (this.selectedIndex() !== -1) {
            return this.shownOptions().some(option => option.value === value) ? [value] : [];
        }
        return this.showsEmptyOption() ? [undefined] : [];
    });

    /**
     * Whether the list has something to show, which an action always is.
     */
    protected override readonly hasEntries: Signal<boolean> = computed(() => this.shownOptions().length > 0 || this.action() != undefined);

    /**
     * The value the listbox knows the action by.
     */
    protected readonly actionValue: typeof ACTION = ACTION;

    /**
     * The tailwind classes of the list.
     */
    protected readonly popupClasses: Signal<string> = computed(
        () => POPUP_CLASSES[this.action() == undefined ? 'withoutAction' : 'withAction']
    );

    /**
     * The tailwind classes around the action.
     */
    protected readonly actionAreaClasses: string = ACTION_AREA_CLASSES;

    /**
     * The tailwind classes of an option.
     */
    protected readonly optionClasses: string = INPUT_OPTION_CLASSES;

    /**
     * The tailwind classes around the chevron at the end, for the current size.
     */
    protected readonly chevronClasses: Signal<string> = computed(() => CHEVRON_CLASSES[this.size()]);

    /**
     * The chevron that says the select opens a list.
     */
    protected readonly chevronIcon: IconDefinition = faChevronDown;

    /**
     * The errors of the native ValidityState a select can have.
     */
    protected readonly validityErrors: readonly InputValidityError[] = ['valueMissing'];

    /**
     * Whether an option of the native select can't be chosen: when it says so, and every option but the chosen one while
     * read only.
     * @param option - The option.
     * @param index - Its index.
     * @returns Whether it is disabled.
     */
    // a native select ignores readonly. Disabling the other options keeps the value an autofill would change, while the
    // select is still submitted, which a disabled one isn't.
    protected isOptionDisabled(option: InputOption<T>, index: number): boolean {
        return option.disabled === true || (this.readonly() && index !== this.selectedIndex());
    }

    /**
     * Takes the option the browser chose in the native select, like when it autofills it, as the value.
     * @param select - The native select.
     */
    protected updateValue(select: HTMLSelectElement): void {
        // the value of an option is its index, the empty option has none
        this.value.set(select.value === '' ? undefined : this.options()[Number(select.value)]?.value);
    }

    /**
     * Takes the option the user chose in the list as the value, or emits that they chose the action, ends the search and
     * closes the list.
     * @param values - The chosen values of the listbox.
     */
    protected choose(values: (T | typeof ACTION | undefined)[]): void {
        const [value] = values;
        if (value === ACTION) {
            this.endSearch();
            this.combobox()?.expanded.set(false);
            this.actionChosen.emit();
            return;
        }
        // Enter or a click on the chosen option deselects it in the listbox, which for a select only confirms it. The bound
        // values are always options, so the listbox never empties them on its own.
        if (values.length) {
            this.value.set(value);
        }
        this.endSearch();
        this.combobox()?.expanded.set(false);
        this.showValidationError.set(true);
    }

    /**
     * Resolves the classes of the combobox, which looks like an input and opens a list on click like a button, with room
     * for the chevron. A searchable one is an input that keeps its own cursor.
     * @returns The tailwind classes.
     */
    protected override resolveExtraClasses(): string {
        return this.searchable() ? COMBOBOX_SIZE_CLASSES[this.size()] : `${COMBOBOX_CLASSES} ${COMBOBOX_SIZE_CLASSES[this.size()]}`;
    }
}