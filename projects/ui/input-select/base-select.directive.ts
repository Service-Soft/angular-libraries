import { Combobox } from '@angular/aria/combobox';
import { booleanAttribute, computed, Directive, effect, input, InputSignal, InputSignalWithTransform, model, ModelSignal, Signal, signal, untracked, viewChild, WritableSignal } from '@angular/core';
import { BaseInputDirective, InputOption, InputUtilities } from '@service-soft/ui/input';

/**
 * What ui-input-select and ui-input-multi-select share: their options, and the search of a searchable one, whose
 * combobox is an input. What the user types filters the options by their labels, until they leave
 * it or choose an option of a select. Bind the text with [(query)] to load the options that fit it from a backend.
 */
@Directive()
export abstract class BaseSelectDirective<V, T> extends BaseInputDirective<V, HTMLSelectElement> {
    /**
     * The options to choose from, in the order they show.
     */
    readonly options: InputSignal<InputOption<T>[]> = input.required<InputOption<T>[]>();

    /**
     * Whether the user types in it to search the options by their labels, like for a long list.
     */
    readonly searchable: InputSignalWithTransform<boolean, unknown> = input(this.config.searchable, { transform: booleanAttribute });

    /**
     * What the user typed to search the options, empty while they don't search.
     */
    readonly query: ModelSignal<string> = model('');

    /**
     * The combobox, the input of a searchable one.
     */
    // not required: it is in one of two blocks of the template, which a required query can't see while the view is
    // created. The popup waits for it.
    protected readonly combobox: Signal<Combobox | undefined> = viewChild(Combobox);

    /**
     * The labels of the chosen options, which the combobox shows while the user doesn't search, undefined while none is.
     */
    protected abstract readonly chosenLabel: Signal<string | undefined>;

    /**
     * Whether the user typed in the input since they last left it or chose an option of a select.
     */
    protected readonly searching: WritableSignal<boolean> = signal(false);

    /**
     * The options the list shows: the ones whose label contains what the user typed, else all of them.
     */
    protected readonly shownOptions: Signal<InputOption<T>[]> = computed(() => {
        return this.searching() ? InputUtilities.findOptionsByLabel(this.options(), this.query()) : this.options();
    });

    /**
     * Whether the list has something to show.
     */
    protected readonly hasEntries: Signal<boolean> = computed(() => this.shownOptions().length > 0);

    /**
     * What the input of a searchable one shows, which the combobox writes into it: what the user typed while they
     * search, else the labels of the chosen options.
     */
    protected readonly searchText: Signal<string> = computed(() => this.searching() ? this.query() : this.chosenLabel() ?? '');

    constructor() {
        super();
        // the combobox opens the list on every keystroke, also for a text no option contains, which would show an empty
        // box and tell screen readers a list is there. Typing on opens it again.
        effect(() => {
            const combobox: Combobox | undefined = this.combobox();
            if (combobox?.expanded() === true && this.searching() && !this.hasEntries()) {
                combobox.expanded.set(false);
            }
        });
        // the options of a backend arrive after the keystroke that asked for them, for which the effect above closed the
        // list again, as nothing fit yet. Only new options open it, so Escape still closes it while the user types.
        effect(() => {
            this.options();
            untracked(() => {
                const element: HTMLElement | undefined = this.combobox()?.element;
                const focused: boolean = element?.ownerDocument.activeElement === element && element != undefined;
                if (focused && this.searching() && this.hasEntries()) {
                    this.combobox()?.expanded.set(true);
                }
            });
        });
    }

    /**
     * Opens the list on a click into the input, which the combobox of an input only does for the arrow down or a
     * keystroke, with the labels of the chosen options selected, so typing replaces them.
     * @param searchInput - The input.
     */
    protected open(searchInput: HTMLInputElement): void {
        if (this.readonly() || this.disabled()) {
            return;
        }
        this.combobox()?.expanded.set(true);
        if (!this.searching()) {
            searchInput.select();
        }
    }

    /**
     * Searches the options for what the user typed.
     * @param text - The text of the input.
     */
    protected search(text: string): void {
        this.searching.set(true);
        this.query.set(text);
    }

    /**
     * Ends the search, so the input shows the chosen options again.
     */
    protected endSearch(): void {
        this.searching.set(false);
        this.query.set('');
    }

    /**
     * Ends the search once the user leaves the combobox, and shows its error from then on.
     */
    protected leave(): void {
        this.endSearch();
        this.showValidationError.set(true);
    }
}