import { NgTemplateOutlet } from '@angular/common';
import { afterEveryRender, Component, computed, ElementRef, inject, Injector, input, InputSignal, linkedSignal, output, OutputEmitterRef, runInInjectionContext, Signal, TemplateRef, WritableSignal } from '@angular/core';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons/faTrashCan';
import { ArraySummaryItem, EntityUtilities, PropertyText, RowsArrayPropertyMetadata } from '@service-soft/ngx-entity/entity';
import { ENTITY_ARRAY_FIELD_CONFIG, EntityArrayFieldConfig, EntityArrayFieldUtilities } from '@service-soft/ngx-entity/field-base';
import { ButtonComponent } from '@service-soft/ui/button';
import { DataListComponent } from '@service-soft/ui/data-list';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { INPUT_CONFIG, InputConfig, InputHintComponent } from '@service-soft/ui/input';

import { EntityFormChange } from './entity-form-change.model';
import { EntityFormArray, EntityFormField, EntityFormItemContext } from './entity-form-layout.model';

let nextId: number = 0;

// each object, with a line above every one but the first: always, or only where the fields stack on small screens.
const ITEM_CLASSES: string = 'grid items-start gap-2 border-outline not-first-of-type:border-t not-first-of-type:pt-form-field sm:grid-cols-[1fr_auto]';
const UNDIVIDED_ITEM_CLASSES: string = `${ITEM_CLASSES} sm:not-first-of-type:border-t-0 sm:not-first-of-type:pt-0`;

// what the user can focus, without the inputs only the browser checks.
const FOCUSABLE: string = ':is(input, select, textarea, button):not([tabindex="-1"])';

/**
 * The objects of an array that shows them as rows of their fields, with the buttons that add and remove one, and its
 * summary below them. Internal to the form, whose rows show the fields of each object with the template they give it.
 */
@Component({
    selector: 'ngx-entity-form-array',
    templateUrl: './entity-form-array.component.html',
    imports: [NgTemplateOutlet, ButtonComponent, IconComponent, DataListComponent, InputHintComponent],
    host: { class: 'block' }
})
export class EntityFormArrayComponent {
    /**
     * The field of the array.
     */
    readonly field: InputSignal<EntityFormField<object>> = input.required<EntityFormField<object>>();

    /**
     * Its objects, with what the user can do with them.
     */
    readonly array: InputSignal<EntityFormArray> = input.required<EntityFormArray>();

    /**
     * The values of the entity the array is in, which the callbacks of the array get, and those of the properties of
     * its objects as their second argument.
     */
    readonly entity: InputSignal<Partial<object>> = input.required<Partial<object>>();

    /**
     * The values of the entity the entity is in, when it is an object of another array that shows as rows.
     */
    readonly parent: InputSignal<object | undefined> = input<object>();

    /**
     * The problems the server or a rule found, by the path of their value.
     */
    readonly problems: InputSignal<Partial<Record<string, string>>> = input.required<Partial<Record<string, string>>>();

    /**
     * The template that shows the fields of an object.
     */
    readonly itemRows: InputSignal<TemplateRef<EntityFormItemContext>> = input.required<TemplateRef<EntityFormItemContext>>();

    /**
     * Emits the objects once one was added or removed.
     */
    readonly changed: OutputEmitterRef<EntityFormChange> = output<EntityFormChange>();

    /**
     * The texts of the fields of arrays.
     */
    protected readonly labels: EntityArrayFieldConfig = inject(ENTITY_ARRAY_FIELD_CONFIG);

    private readonly inputConfig: InputConfig = inject(INPUT_CONFIG);

    // the functions of the property run in it, like one that resolves its summary.
    private readonly injector: Injector = inject(Injector);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    // what gets the focus once it shows: the first field of an added object, or the button that adds one after one was
    // removed. The objects change in the values of the form, which renders them after the change went through it, and
    // the fields of an added one load their components before they show.
    private focusTarget: string | undefined;

    /**
     * The icon of the button that removes an object.
     */
    protected readonly removeIcon: IconDefinition = faTrashCan;

    /**
     * The id of the error, which the button that adds an object is described by.
     */
    protected readonly errorId: string = `ngx-entity-form-array-${nextId++}-error`;

    /**
     * Whether the error shows: once the browser found the array invalid, or the user removed an object.
     */
    // right away for a problem the server found, and true from then on, like the error of a field.
    protected readonly showError: WritableSignal<boolean> = linkedSignal<string | undefined, boolean>({
        source: () => this.problems()[this.field().valueKey],
        computation: (problem, previous) => problem != undefined || (previous?.value ?? false)
    });

    private readonly metadata: Signal<RowsArrayPropertyMetadata<object>> = computed(() => {
        const { property } = this.field();
        if (!EntityUtilities.isRowsArray(property.metadata)) {
            throw new Error(`The rows of an array got the ${property.metadata.type} property "${property.key}".`);
        }
        return property.metadata;
    });

    /**
     * The label of the array.
     */
    protected readonly label: Signal<string> = computed(() => EntityUtilities.resolveText(this.metadata().displayName, this.injector));

    /**
     * The label of each object, like 'Lines 2', which names its group and the button that removes it.
     */
    protected readonly itemLabels: Signal<string[]> = computed(() => {
        const label: string = this.label();
        return this.array().items.map((_, index) => this.labels.itemLabel(label, index + 1));
    });

    /**
     * The classes of each object.
     */
    protected readonly itemClasses: Signal<string> = computed(() => this.metadata().items.divided ? ITEM_CLASSES : UNDIVIDED_ITEM_CLASSES);

    /**
     * The label of the button that adds an object.
     */
    protected readonly addLabel: Signal<string> = computed(() => {
        const text: PropertyText | undefined = this.metadata().items.addLabel;
        return text == undefined ? this.labels.addLabel : EntityUtilities.resolveText(text, this.injector);
    });

    /**
     * The hint of the array, shown as an info button beside its label or below the objects, by the hintDisplay of the
     * config of the inputs.
     */
    protected readonly hint: Signal<string | undefined> = computed(() => {
        const description: RowsArrayPropertyMetadata<object>['description'] = this.metadata().description;
        return description == undefined
            ? undefined
            : EntityUtilities.resolveDescription(description, this.entity(), this.injector, this.parent());
    });

    /**
     * The hint the info button beside the label shows.
     */
    protected readonly iconHint: Signal<string | undefined> = computed(() => {
        return this.inputConfig.hintDisplay === 'icon' ? this.hint() : undefined;
    });

    /**
     * The hint below the objects.
     */
    protected readonly textHint: Signal<string | undefined> = computed(() => {
        return this.inputConfig.hintDisplay === 'text' ? this.hint() : undefined;
    });

    /**
     * The id of the text of the hint, which the info button is described by.
     */
    protected readonly hintId: string = `ngx-entity-form-array-${nextId++}-hint`;

    /**
     * What shows below the objects, like the sums of their amounts.
     */
    protected readonly summary: Signal<ArraySummaryItem[]> = computed(() => {
        const summary: RowsArrayPropertyMetadata<object>['summary'] = this.metadata().summary;
        const entity: Partial<object> = this.entity();
        const parent: object | undefined = this.parent();
        return summary == undefined ? [] : runInInjectionContext(this.injector, () => summary(entity, parent));
    });

    /**
     * What is wrong with the array as a whole: that a required one has no object, the number of its objects, or the
     * problem of the server or a rule.
     */
    protected readonly error: Signal<string | undefined> = computed(() => {
        const count: number = this.array().items.length;
        const problem: string | undefined = this.problems()[this.field().valueKey];
        return this.field().required && count === 0
            ? this.inputConfig.errorMessages.valueMissing
            : EntityArrayFieldUtilities.resolveCountError(this.metadata(), count, this.labels, this.entity(), this.injector, this.parent())
                ?? problem;
    });

    constructor() {
        afterEveryRender(() => {
            const target: HTMLElement | undefined = this.focusTarget == undefined
                ? undefined
                : this.element.querySelector<HTMLElement>(this.focusTarget) ?? undefined;
            if (target != undefined) {
                this.focusTarget = undefined;
                target.focus();
            }
        });
    }

    /**
     * Adds an object with the defaults of its class, and gives the focus to its first field once it shows.
     */
    protected add(): void {
        const items: unknown[] = this.resolveItems();
        const item: Partial<object> = EntityUtilities.resolveDefaults(this.metadata().items.cls(), this.injector);
        this.changed.emit({ key: this.field().valueKey, value: [...items, item] });
        // within the fields of the object, not its button that removes it, which shows before them
        this.focusTarget = `[data-entity-form-key^="${this.field().valueKey}.${items.length}."] ${FOCUSABLE}`;
    }

    /**
     * Removes an object, and gives the focus to the button that adds one, as the field that had it is gone.
     * @param index - The position of the object.
     */
    protected remove(index: number): void {
        this.changed.emit({ key: this.field().valueKey, value: this.resolveItems().filter((_, position) => position !== index) });
        this.showError.set(true);
        this.focusTarget = '[data-entity-form-add]';
    }

    /**
     * Shows the error instead of the popup of the browser.
     * @param event - The invalid event of the input the browser checks.
     */
    protected showInvalid(event: Event): void {
        event.preventDefault();
        this.showError.set(true);
    }

    /**
     * Gives the focus the form gives the input the browser checks to the button that adds an object, or else to the
     * first field.
     */
    protected focusFirst(): void {
        const add: HTMLElement | null = this.element.querySelector<HTMLElement>('[data-entity-form-add]');
        (add ?? this.element.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    }

    private resolveItems(): unknown[] {
        const items: unknown = Reflect.get(this.entity(), this.field().property.key);
        return Array.isArray(items) ? items : [];
    }
}