import { Component, computed, ElementRef, inject, LOCALE_ID, runInInjectionContext, Signal, Type, viewChild } from '@angular/core';
import { faPen } from '@fortawesome/free-solid-svg-icons/faPen';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons/faTrashCan';
import { ArrayPropertyMetadata, ArraySummaryItem, EntityClass, EntityProperty, EntityTextUtilities, EntityUtilities, ObjectArrayItemMetadata, OneOfArrayItemMetadata, PropertyMetadata, PropertyText } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective, ENTITY_ARRAY_FIELD_CONFIG, ENTITY_FORM_COMPONENT, EntityArrayFieldConfig, EntityArrayFieldUtilities } from '@service-soft/ngx-entity/field-base';
import { ButtonComponent } from '@service-soft/ui/button';
import { DataListComponent } from '@service-soft/ui/data-list';
import { DialogOptions, DialogService } from '@service-soft/ui/dialog';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { INPUT_CONFIG, InputConfig } from '@service-soft/ui/input';
import { LocalTableColumn, LocalTableComponent } from '@service-soft/ui/local-table';
import { TableActionsComponent } from '@service-soft/ui/table';

import { EntityObjectArrayDialogData } from './entity-object-array-dialog-data.model';
import { EntityObjectArrayDialogComponent } from './entity-object-array-dialog.component';

let nextId: number = 0;

/**
 * The field of an array of objects, like the positions of an invoice: a table of them, each with buttons that edit and
 * remove it, and a button that adds one. Adding and editing happen in a dialog with the fields of the class of the
 * items. A required array needs an item, and the field adds none beyond the maxItems of the array and removes none below
 * its minItems. Its summary shows below the table. It is part of an entity form, which gives it the form of the dialog.
 * An array of oneOf items, zibri's `{ shape, value }`, shows the shape and the value of each, and its dialog asks for
 * the shape before the field of the value.
 */
@Component({
    selector: 'ngx-entity-object-array-field',
    templateUrl: './entity-object-array-field.component.html',
    imports: [LocalTableComponent, TableActionsComponent, ButtonComponent, IconComponent, DataListComponent],
    host: { class: 'block' }
})
export class EntityObjectArrayFieldComponent<T extends object> extends BaseEntityFieldDirective<T, object[]> {
    private readonly form: Type<unknown> = inject(ENTITY_FORM_COMPONENT);

    private readonly dialogs: DialogService = inject(DialogService);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly inputConfig: InputConfig = inject(INPUT_CONFIG);

    // not there while the array has the most items it may have.
    private readonly addButton: Signal<ElementRef<HTMLButtonElement> | undefined> = viewChild('addButton', { read: ElementRef });

    /**
     * The texts of the field.
     */
    protected readonly labels: EntityArrayFieldConfig = inject(ENTITY_ARRAY_FIELD_CONFIG);

    /**
     * The icon of the button of a row that edits its item.
     */
    protected readonly editIcon: IconDefinition = faPen;

    /**
     * The icon of the button of a row that removes its item.
     */
    protected readonly removeIcon: IconDefinition = faTrashCan;

    /**
     * The id of the error.
     */
    protected readonly errorId: string = `ngx-entity-object-array-${nextId++}-error`;

    /**
     * What the items of the array say about themselves.
     */
    protected readonly items: Signal<ObjectArrayItemMetadata | OneOfArrayItemMetadata> = computed(() => {
        const items: ArrayPropertyMetadata<T>['items'] = this.metadata().items;
        if (items.type !== 'object' && items.type !== 'oneOf') {
            throw this.resolveKindError('array');
        }
        return items;
    });

    private readonly metadata: Signal<ArrayPropertyMetadata<T>> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'array') {
            throw this.resolveKindError('array');
        }
        return metadata;
    });

    /**
     * The class of the items, which the dialog shows the fields of. The one of oneOf items is made for them: a select
     * of the shape, and the field of the value as that shape.
     */
    private readonly cls: Signal<EntityClass<object>> = computed(() => {
        const items: ObjectArrayItemMetadata | OneOfArrayItemMetadata = this.items();
        return items.type === 'object'
            ? items.cls()
            : EntityUtilities.resolveOneOfItemClass(items, this.labels.shapeLabel, this.labels.valueLabel);
    });

    /**
     * The items.
     */
    protected readonly rows: Signal<object[]> = computed(() => this.value() ?? []);

    /**
     * The label of the button that adds an item.
     */
    protected readonly addLabel: Signal<string> = computed(() => {
        const text: PropertyText | undefined = this.items().addLabel;
        return text == undefined ? this.labels.addLabel : EntityUtilities.resolveText(text, this.injector);
    });

    /**
     * The columns of the table: the properties the items name, else every one the form displays.
     */
    protected readonly columns: Signal<LocalTableColumn<object>[]> = computed(() => {
        const items: ObjectArrayItemMetadata | OneOfArrayItemMetadata = this.items();
        const properties: EntityProperty<object>[] = EntityUtilities.resolveProperties(this.cls());
        const shown: EntityProperty<object>[] = items.type === 'oneOf' || items.columns == undefined
            ? properties.filter(({ metadata }) => metadata.display !== false && metadata.type !== 'oneToMany')
            : items.columns.flatMap(key => properties.filter(property => property.key === key));
        return shown.map(({ key, metadata }) => ({
            key,
            label: EntityUtilities.resolveText(metadata.displayName, this.injector),
            value: row => EntityTextUtilities.resolveText(metadata, Reflect.get(row, key), row, this.labels, this.locale, this.injector),
            // a number named by a label reads like a text
            align: metadata.type === 'number' && metadata.enum == undefined && metadata.options == undefined ? 'end' : 'start'
        }));
    });

    /**
     * Whether an item is in the array twice, while it doesn't allow duplicates.
     */
    protected readonly hasDuplicates: Signal<boolean> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        return metadata.type === 'array' && !metadata.allowDuplicates && EntityUtilities.hasDuplicates(this.rows());
    });

    /**
     * The error of fewer items than the minItems of the array, or more than its maxItems.
     */
    private readonly countError: Signal<string | undefined> = computed(() => {
        return EntityArrayFieldUtilities.resolveCountError(
            this.metadata(),
            this.rows().length,
            this.labels,
            this.entity(),
            this.injector,
            this.parent()
        );
    });

    /**
     * Whether another item can be added, which the maxItems of the array don't allow.
     */
    protected readonly canAdd: Signal<boolean> = computed(() => {
        const maxItems: number | undefined = EntityUtilities.resolveNumberBound(
            this.metadata().maxItems,
            this.entity(),
            this.injector,
            this.parent()
        );
        return !this.readonly() && (maxItems == undefined || this.rows().length < maxItems);
    });

    /**
     * Whether an item can be removed, which the fewest items the array needs don't allow.
     */
    protected readonly canRemove: Signal<boolean> = computed(() => {
        return this.rows().length > EntityUtilities.resolveMinItems(this.metadata(), this.entity(), this.injector, this.parent());
    });

    /**
     * What shows below the table, like the sums of the amounts of the items.
     */
    protected readonly summary: Signal<ArraySummaryItem[]> = computed(() => {
        const summary: ArrayPropertyMetadata<T>['summary'] = this.metadata().summary;
        const entity: Partial<T> = this.entity();
        const parent: object | undefined = this.parent();
        return summary == undefined ? [] : runInInjectionContext(this.injector, () => summary(entity, parent));
    });

    /**
     * The value of the input the browser checks, which matches its pattern while the items are valid, and is empty for
     * none, which a required array doesn't allow.
     */
    protected readonly checkedValue: Signal<string> = computed(() => {
        if (this.hasDuplicates()) {
            return 'duplicate';
        }
        if (this.countError() != undefined) {
            return 'count';
        }
        return this.rows().length === 0 ? '' : 'filled';
    });

    /**
     * The error of an item that is in the array twice, which shows right away, as the user just added it. Else, once
     * shown, the error of a required array without an item, of the number of items, or the problem of the server.
     */
    protected readonly error: Signal<string | undefined> = computed(() => {
        if (this.hasDuplicates()) {
            return this.labels.duplicateError;
        }
        if (!this.showError()) {
            return undefined;
        }
        return this.required() && this.rows().length === 0
            ? this.inputConfig.errorMessages.valueMissing
            : this.countError() ?? this.problem();
    });

    /**
     * Moves the focus the form gives the input the browser checks to the button that adds an item.
     */
    protected focusAddButton(): void {
        this.addButton()?.nativeElement.focus();
    }

    /**
     * Shows the error once the form was submitted, instead of the popup of the browser.
     * @param event - The invalid event of the input the browser checks.
     */
    protected showInvalid(event: Event): void {
        event.preventDefault();
        this.showError.set(true);
    }

    /**
     * Adds an item, with the defaults of its class, once the dialog closes with it.
     */
    protected async add(): Promise<void> {
        const defaults: Partial<object> = EntityUtilities.resolveDefaults(this.cls(), this.injector);
        const text: PropertyText | undefined = this.items().addTitle;
        const title: string = text == undefined ? this.labels.addTitle(this.label()) : EntityUtilities.resolveText(text, this.injector);
        const item: object | undefined = await this.openDialog(title, 'create', defaults);
        if (item != undefined) {
            this.value.set([...this.rows(), item]);
        }
    }

    /**
     * Edits an item, in place, once the dialog closes with it.
     * @param item - The item.
     */
    protected async edit(item: object): Promise<void> {
        const text: PropertyText | undefined = this.items().editTitle;
        const title: string = text == undefined ? this.labels.editTitle(this.label()) : EntityUtilities.resolveText(text, this.injector);
        const edited: object | undefined = await this.openDialog(title, 'update', { ...item });
        if (edited != undefined) {
            this.value.set(this.rows().map(candidate => candidate === item ? edited : candidate));
        }
    }

    /**
     * Removes an item.
     * @param item - The item.
     */
    protected remove(item: object): void {
        this.value.set(this.rows().filter(candidate => candidate !== item));
        this.showError.set(true);
    }

    /**
     * Resolves the name of a button of an item, with its first value.
     * @param action - The text of the button.
     * @param item - The item.
     * @returns The name.
     */
    protected resolveActionLabel(action: string, item: object): string {
        const first: LocalTableColumn<object> | undefined = this.columns()[0];
        return first == undefined
            ? action
            : $localize`:@@ngx-entity.field-object-array.actionLabel:${action}:action: ${first.value(item)}:value:`;
    }

    private async openDialog(
        title: string,
        mode: EntityObjectArrayDialogData['mode'],
        value: Partial<object>
    ): Promise<object | undefined> {
        const data: EntityObjectArrayDialogData = {
            title,
            form: this.form,
            cls: this.cls(),
            mode,
            value,
            saveLabel: this.labels.saveLabel,
            cancelLabel: this.labels.cancelLabel
        };
        const options: DialogOptions = { closeOnEscape: true, size: 'lg', injector: this.injector };
        return await this.dialogs.open<object>(EntityObjectArrayDialogComponent, data, options).closed;
    }
}