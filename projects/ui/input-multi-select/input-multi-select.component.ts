import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { Component, computed, model, ModelSignal, Signal } from '@angular/core';
import { faCheck } from '@fortawesome/free-solid-svg-icons/faCheck';
import { faChevronDown } from '@fortawesome/free-solid-svg-icons/faChevronDown';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { INPUT_OPTION_CLASSES, INPUT_POPUP_CLASSES, InputFieldComponent, InputOption, InputOptionTextComponent, InputPopupDirective, InputSize, InputValidityError } from '@service-soft/ui/input';
import { BaseSelectDirective } from '@service-soft/ui/input-select';

// like the combobox of ui-input-select: a div has no disabled state of its own, the combobox sets aria-disabled, and a
// read only one can't be opened. A group, so the chevron can follow aria-expanded.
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
 * An option of the native select, with whether it is chosen.
 */
type NativeOption<T> = {
    /**
     * The option.
     */
    option: InputOption<T>,
    /**
     * Whether it is chosen.
     */
    chosen: boolean
};

/**
 * A select to choose any number of several options, like the statuses a list shows, with its label, hint and
 * validation error. A click or Enter on an option chooses it or takes it back, and the list stays open until the user
 * leaves it. Bind its value two-way with [(value)], the chosen values in the order of the options, empty while none
 * is. The options can hold any value, compared by identity. A searchable one is typed in, which filters the options
 * by their labels, for a long list; bind [(query)] to load the options that fit the text from a backend. A native
 * multiple select underneath is what the browser validates, submits and autofills, so a required one needs at least
 * one option. The error shows once the user left it or tried to submit its form, or when showValidationError is set
 * to true. Unset inputs fall back to the values provided with provideInputConfig.
 */
@Component({
    selector: 'ui-input-multi-select',
    templateUrl: './input-multi-select.component.html',
    imports: [Combobox, ComboboxPopup, ComboboxWidget, IconComponent, InputFieldComponent, InputOptionTextComponent, InputPopupDirective, Listbox, Option],
    host: {
        class: 'flex flex-col'
    }
})
export class InputMultiSelectComponent<T> extends BaseSelectDirective<T[], T> {
    /**
     * The values of the chosen options, in the order of the options.
     */
    readonly value: ModelSignal<T[]> = model<T[]>([]);

    /**
     * The options of the native select, each with whether it is chosen.
     */
    protected readonly nativeOptions: Signal<NativeOption<T>[]> = computed(() => {
        const value: T[] = this.value();
        return this.options().map(option => ({ option, chosen: value.includes(option.value) }));
    });

    /**
     * The labels of the chosen options, separated by commas, undefined while none is.
     */
    protected readonly chosenLabel: Signal<string | undefined> = computed(() => {
        const labels: string[] = this.nativeOptions().filter(({ chosen }) => chosen)
            .map(({ option }) => option.label);
        return labels.length === 0 ? undefined : labels.join(', ');
    });

    /**
     * The tailwind classes of the labels of the chosen options, or of the placeholder.
     */
    protected readonly chosenLabelClasses: Signal<string> = computed(
        () => CHOSEN_LABEL_CLASSES[this.chosenLabel() == undefined ? 'placeholder' : 'chosen']
    );

    /**
     * The chosen values the list shows, as the listbox takes them.
     */
    // only the shown ones: the listbox drops a value that has no option, like a chosen one a search filtered out.
    protected readonly shownValue: Signal<T[]> = computed(() => {
        const shown: T[] = this.shownOptions().map(option => option.value);
        return this.value().filter(value => shown.includes(value));
    });

    /**
     * The tailwind classes of the list.
     */
    protected readonly popupClasses: string = INPUT_POPUP_CLASSES;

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
     * The mark in front of a chosen option.
     */
    protected readonly checkIcon: IconDefinition = faCheck;

    /**
     * The errors of the native ValidityState a select can have.
     */
    protected readonly validityErrors: readonly InputValidityError[] = ['valueMissing'];

    /**
     * Whether an option of the native select can't be chosen: when it says so, and every option that isn't chosen while
     * read only.
     * @param nativeOption - The option, with whether it is chosen.
     * @returns Whether it is disabled.
     */
    // a native select ignores readonly. Disabling the other options keeps the value an autofill would change, while the
    // select is still submitted, which a disabled one isn't.
    protected isOptionDisabled(nativeOption: NativeOption<T>): boolean {
        return nativeOption.option.disabled === true || (this.readonly() && !nativeOption.chosen);
    }

    /**
     * Takes the options the browser chose in the native select, like when it autofills it, as the value.
     * @param select - The native select.
     */
    protected updateValue(select: HTMLSelectElement): void {
        // the value of an option is its index
        const chosen: Set<number> = new Set([...select.selectedOptions].map(option => Number(option.value)));
        this.value.set(this.options().filter((_, index) => chosen.has(index))
            .map(option => option.value));
    }

    /**
     * Takes the options the user chose in the list as the value, with the chosen ones a search hides, in the order of
     * the options. The list stays open.
     * @param values - The chosen values of the listbox, of the options it shows.
     */
    protected choose(values: T[]): void {
        const shown: T[] = this.shownOptions().map(option => option.value);
        const chosen: T[] = [...this.value().filter(value => !shown.includes(value)), ...values];
        this.value.set(this.options().filter(option => chosen.includes(option.value))
            .map(option => option.value));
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