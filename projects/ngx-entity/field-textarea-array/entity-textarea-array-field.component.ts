import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { afterNextRender, Component, computed, ElementRef, inject, linkedSignal, Signal, untracked, viewChild, viewChildren, WritableSignal } from '@angular/core';
import { faGripVertical } from '@fortawesome/free-solid-svg-icons/faGripVertical';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons/faTrashCan';
import { ArrayPropertyMetadata, EntityUtilities, PropertyMetadata, StringArrayItemMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective, ENTITY_ARRAY_FIELD_CONFIG, EntityArrayFieldConfig, EntityArrayFieldUtilities } from '@service-soft/ngx-entity/field-base';
import { ButtonComponent } from '@service-soft/ui/button';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { INPUT_CONFIG, InputConfig, InputTextBadge, InputUtilities, InputValidation } from '@service-soft/ui/input';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { MenuComponent, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';
import { PersonalDataPlaceholders } from 'zibri-contract';

let nextId: number = 0;

// what an item without placeholders shows, the same array each time.
const NO_BADGES: InputTextBadge[] = [];

// the arrow keys that move an item with alt, by how far.
const MOVE_STEPS: Record<string, number | undefined> = { ArrowUp: -1, ArrowDown: 1 };

/**
 * The field of an array of strings with displayStyle 'textarea': a field of several lines for each item, like the
 * paragraphs of a text, which are added, removed, and dragged into another order by their handles. The menu of a handle
 * and alt with the arrow keys up and down move an item without a pointer. An item can't be empty, and the field always
 * shows the fewest items the array needs, its minItems or one of a required array, and adds none beyond its maxItems.
 */
@Component({
    selector: 'ngx-entity-textarea-array-field',
    templateUrl: './entity-textarea-array-field.component.html',
    imports: [
        CdkDrag,
        CdkDragHandle,
        CdkDropList,
        ButtonComponent,
        EmptyStateComponent,
        IconComponent,
        InputTextareaComponent,
        MenuComponent,
        MenuItemComponent,
        MenuTriggerDirective
    ],
    host: { class: 'block' }
})
export class EntityTextareaArrayFieldComponent<T extends object> extends BaseEntityFieldDirective<T, string[]> {
    private readonly config: InputConfig = inject(INPUT_CONFIG);

    /**
     * The texts of the buttons and labels.
     */
    protected readonly labels: EntityArrayFieldConfig = inject(ENTITY_ARRAY_FIELD_CONFIG);

    /**
     * The icon of the handle of an item.
     */
    protected readonly handleIcon: typeof faGripVertical = faGripVertical;

    /**
     * The icon of the button of an item that removes it.
     */
    protected readonly removeIcon: IconDefinition = faTrashCan;

    /**
     * The id of the text that says how the handles move by the keyboard.
     */
    protected readonly hintId: string = `ngx-entity-textarea-array-${nextId}-hint`;

    /**
     * The id of the error.
     */
    protected readonly errorId: string = `ngx-entity-textarea-array-${nextId++}-error`;

    private readonly addButton: Signal<ElementRef<HTMLButtonElement>> = viewChild.required('addButton', { read: ElementRef });

    private readonly handles: Signal<readonly ElementRef<HTMLButtonElement>[]> = viewChildren('handle', { read: ElementRef });

    private readonly inputs: Signal<readonly InputTextareaComponent[]> = viewChildren(InputTextareaComponent);

    /**
     * What the strings of the array say about themselves.
     */
    protected readonly items: Signal<StringArrayItemMetadata> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'array' || metadata.items.type !== 'string') {
            throw this.resolveKindError('array');
        }
        return metadata.items;
    });

    /**
     * The items, and empty ones up to the fewest the array needs, one for a required array, whose fields then say that
     * they are missing.
     */
    protected readonly rows: Signal<string[]> = computed(() => {
        const value: string[] = this.value() ?? [];
        const missing: number = this.minItems() - value.length;
        return missing > 0 ? [...value, ...Array.from({ length: missing }, () => '')] : value;
    });

    /**
     * The placeholders of personal data in the text of each item, which show as badges that are only deleted as a
     * whole. They move with the text of their item as the user edits it, and with the item as it moves.
     */
    // by the index of the item as the server answered it, so only a new entity of the server places them again: the
    // items the user added, removed and moved meanwhile keep theirs.
    private readonly badges: WritableSignal<InputTextBadge[][]> = linkedSignal(() => {
        const placeholders: PersonalDataPlaceholders = this.personalDataPlaceholders();
        const name: string = this.name();
        return untracked(this.rows).map((_row, index) => placeholders[`${name}.${index}`] ?? NO_BADGES);
    });

    /**
     * The badges of each row, none for one beyond the items.
     */
    protected readonly rowBadges: Signal<InputTextBadge[][]> = computed(() => {
        const badges: InputTextBadge[][] = this.badges();
        return this.rows().map((_row, index) => badges[index] ?? NO_BADGES);
    });

    /**
     * Whether an item can be removed: not one of the fewest the array needs.
     */
    protected readonly canRemove: Signal<boolean> = computed(() => this.rows().length > this.minItems());

    /**
     * Whether an item can be added: not beyond the maxItems of the array.
     */
    protected readonly canAdd: Signal<boolean> = computed(() => {
        const maxItems: number | undefined = EntityUtilities.resolveNumberBound(
            this.metadata().maxItems,
            this.entity(),
            this.injector,
            this.parent()
        );
        return maxItems == undefined || this.rows().length < maxItems;
    });

    /**
     * The error of the array as a whole: more items than its maxItems, like from the server, or the problem of the
     * server. Fewer than its minItems show as empty fields.
     */
    protected readonly error: Signal<string | undefined> = computed(() => {
        const count: string | undefined = EntityArrayFieldUtilities.resolveCountError(
            this.metadata(),
            this.rows().length,
            this.labels,
            this.entity(),
            this.injector,
            this.parent()
        );
        return count ?? this.problem();
    });

    private readonly metadata: Signal<ArrayPropertyMetadata<T>> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'array') {
            throw this.resolveKindError('array');
        }
        return metadata;
    });

    // the fewest items the array needs, one for a required array.
    private readonly minItems: Signal<number> = computed(() => {
        return EntityUtilities.resolveMinItems(this.metadata(), this.entity(), this.injector, this.parent());
    });

    /**
     * The check of the field of each item.
     */
    protected readonly validations: Signal<InputValidation<string>[]> = computed(() => {
        return this.rows().map((_row, index) => this.resolveValidation(index));
    });

    // the pattern of an item, and that it isn't in the array before it already, while the array doesn't allow
    // duplicates. The problem of the server is the one of the whole array, which shows below the fields.
    private resolveValidation(index: number): InputValidation<string> {
        return text => {
            const items: StringArrayItemMetadata = this.items();
            const source: string | undefined = items.regex instanceof RegExp ? items.regex.source : items.regex;
            const metadata: PropertyMetadata<T> = this.property().metadata;
            const duplicate: boolean = metadata.type === 'array' && !metadata.allowDuplicates && text !== ''
                && this.rows().slice(0, index)
                    .includes(text);
            return InputUtilities.resolvePatternError(text, source, this.config)
                ?? (duplicate ? this.labels.duplicateError : undefined);
        };
    }

    /**
     * Moves the focus the form gives the input the browser checks to the button that adds an item.
     */
    protected focusAddButton(): void {
        this.addButton().nativeElement.focus();
    }

    /**
     * Resolves the label of the field of an item, like 'Paragraphs 2'.
     * @param index - The index of the item.
     * @returns The label.
     */
    protected resolveItemLabel(index: number): string {
        return this.labels.itemLabel(this.label(), index + 1);
    }

    /**
     * Takes the text of the field of an item.
     * @param index - The index of the item.
     * @param text - The text.
     */
    protected change(index: number, text: string): void {
        const rows: string[] = [...this.rows()];
        rows[index] = text;
        this.value.set(rows);
    }

    /**
     * Takes the badges of the field of an item, which moved with its text.
     * @param index - The index of the item.
     * @param badges - The badges.
     */
    protected changeBadges(index: number, badges: InputTextBadge[]): void {
        const rowBadges: InputTextBadge[][] = [...this.rowBadges()];
        rowBadges[index] = badges;
        this.badges.set(rowBadges);
    }

    /**
     * Adds an empty item at the end, and focuses its field.
     */
    protected add(): void {
        const index: number = this.rows().length;
        this.value.set([...this.rows(), '']);
        afterNextRender(() => this.inputs()[index]?.focus(), { injector: this.injector });
    }

    /**
     * Removes an item.
     * @param index - The index of the item.
     */
    protected remove(index: number): void {
        this.value.set(this.rows().filter((_row, candidate) => candidate !== index));
        this.badges.set(this.rowBadges().filter((_badges, candidate) => candidate !== index));
    }

    /**
     * Moves an item where the drop list of the cdk dropped it.
     * @param event - The drop of the cdk.
     */
    protected drop(event: CdkDragDrop<string[]>): void {
        this.move(event.previousIndex, event.currentIndex);
    }

    /**
     * Moves an item with alt and the arrow keys up and down on its handle.
     * @param event - The key that was pressed.
     * @param index - The index of the item.
     */
    // neither the cdk nor @angular/aria move an item of a list by the keyboard, and the menu of the handle does the
    // same for screen readers, whose arrow keys move through the page instead.
    protected moveByKey(event: KeyboardEvent, index: number): void {
        if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }
        const step: number | undefined = MOVE_STEPS[event.key];
        if (step == undefined) {
            return;
        }
        // also when it can't go further, so the key does nothing else, like scrolling the page
        event.preventDefault();
        this.move(index, index + step);
    }

    /**
     * Moves an item to another place, and the focus with its handle.
     * @param from - The index of the item.
     * @param to - Its new index.
     */
    protected move(from: number, to: number): void {
        const rows: string[] = [...this.rows()];
        if (from === to || to < 0 || to >= rows.length) {
            return;
        }
        const rowBadges: InputTextBadge[][] = [...this.rowBadges()];
        moveItemInArray(rows, from, to);
        moveItemInArray(rowBadges, from, to);
        this.value.set(rows);
        this.badges.set(rowBadges);
        // the fields are kept by their index, so the focus stays at the old place unless it follows the item.
        afterNextRender(() => this.handles()[to]?.nativeElement.focus(), { injector: this.injector });
    }
}