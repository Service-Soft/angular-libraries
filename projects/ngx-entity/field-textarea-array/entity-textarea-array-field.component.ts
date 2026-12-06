import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, Signal, viewChild, viewChildren } from '@angular/core';
import { faGripVertical } from '@fortawesome/free-solid-svg-icons/faGripVertical';
import { PropertyMetadata, StringArrayItemMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective, ENTITY_ARRAY_FIELD_CONFIG, EntityArrayFieldConfig } from '@service-soft/ngx-entity/field-base';
import { ButtonComponent } from '@service-soft/ui/button';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { IconComponent } from '@service-soft/ui/icon';
import { INPUT_CONFIG, InputConfig, InputUtilities, InputValidation } from '@service-soft/ui/input';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { MenuComponent, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';

let nextId: number = 0;

// the arrow keys that move an item with alt, by how far.
const MOVE_STEPS: Record<string, number | undefined> = { ArrowUp: -1, ArrowDown: 1 };

/**
 * The field of an array of strings with displayStyle 'textarea': a field of several lines for each item, like the
 * paragraphs of a text, which are added, removed, and dragged into another order by their handles. The menu of a handle
 * and alt with the arrow keys up and down move an item without a pointer. An item can't be empty, and a required array
 * always shows one.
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

    private readonly injector: Injector = inject(Injector);

    /**
     * The texts of the buttons and labels.
     */
    protected readonly labels: EntityArrayFieldConfig = inject(ENTITY_ARRAY_FIELD_CONFIG);

    /**
     * The icon of the handle of an item.
     */
    protected readonly handleIcon: typeof faGripVertical = faGripVertical;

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
     * The items, and an empty one for a required array without any, whose field then says that it is missing.
     */
    protected readonly rows: Signal<string[]> = computed(() => {
        const value: string[] = this.value() ?? [];
        return value.length === 0 && this.required() ? [''] : value;
    });

    /**
     * Whether an item can be removed: not the last one of a required array.
     */
    protected readonly canRemove: Signal<boolean> = computed(() => !this.required() || this.rows().length > 1);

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
        moveItemInArray(rows, from, to);
        this.value.set(rows);
        // the fields are kept by their index, so the focus stays at the old place unless it follows the item.
        afterNextRender(() => this.handles()[to]?.nativeElement.focus(), { injector: this.injector });
    }
}