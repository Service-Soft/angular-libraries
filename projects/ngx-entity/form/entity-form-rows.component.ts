import { Component, inject, Injector, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { EntityFieldComponent } from '@service-soft/ngx-entity/field';
import { ButtonComponent } from '@service-soft/ui/button';

import { EntityFormArrayComponent } from './entity-form-array.component';
import { EntityFormChange } from './entity-form-change.model';
import { EntityFormConfig } from './entity-form-config.model';
import { ENTITY_FORM_CONFIG } from './entity-form-config.provider';
import { EntityFormConflictView } from './entity-form-conflict-view.model';
import { EntityFormField, EntityFormRow } from './entity-form-layout.model';

/**
 * The rows of a tab of an entity form, each a grid of 12 columns. Internal to the form.
 */
@Component({
    selector: 'ngx-entity-form-rows',
    templateUrl: './entity-form-rows.component.html',
    imports: [EntityFieldComponent, ButtonComponent, EntityFormArrayComponent],
    host: { class: 'flex flex-col gap-form-field' }
})
export class EntityFormRowsComponent<T extends object> {
    /**
     * The rows.
     */
    readonly rows: InputSignal<EntityFormRow<T>[]> = input.required<EntityFormRow<T>[]>();

    /**
     * The values of the form.
     */
    readonly values: InputSignal<Partial<T>> = input.required<Partial<T>>();

    /**
     * The values of the entity an array is in, for the rows of one of its objects, which the callbacks of their
     * properties get as their second argument.
     */
    readonly parent: InputSignal<object | undefined> = input<object>();

    /**
     * The problems the server found, by the key of their property.
     */
    readonly problems: InputSignal<Partial<Record<string, string>>> = input.required<Partial<Record<string, string>>>();

    /**
     * The values someone else saved meanwhile where the user changed them as well, by the key of their property.
     */
    readonly conflicts: InputSignal<Partial<Record<string, EntityFormConflictView>>> = input<
        Partial<Record<string, EntityFormConflictView>>
    >({});

    /**
     * Emits a value the user changed.
     */
    readonly changed: OutputEmitterRef<EntityFormChange> = output<EntityFormChange>();

    /**
     * Emits the entity a field replaced the values with, like one the server answered.
     */
    readonly replaced: OutputEmitterRef<Partial<T>> = output<Partial<T>>();

    /**
     * The texts of the form.
     */
    protected readonly labels: EntityFormConfig = inject(ENTITY_FORM_CONFIG);

    // the functions of the properties run in it, like one that resolves a label.
    private readonly injector: Injector = inject(Injector);

    /**
     * Gets the label of a field, like the one of an inline object that names its group.
     * @param field - The field.
     * @returns The displayName of its property.
     */
    protected getLabel(field: EntityFormField<T>): string {
        return EntityUtilities.resolveText(field.property.metadata.displayName, this.injector);
    }

    /**
     * Takes the entity a field replaced the values with.
     * @param field - The field.
     * @param entity - The new entity.
     */
    // a field of an object gets the object as its entity, which is no entity the form could take as saved.
    protected replace(field: EntityFormField<T>, entity: Partial<T>): void {
        if (field.path == undefined) {
            this.replaced.emit(entity);
        }
    }

    /**
     * Gets the value of a field.
     * @param path - The path of its value, like 'address.city'.
     * @returns Its value.
     */
    protected getValue(path: string): unknown {
        return EntityUtilities.getValueAtPath(this.values(), path);
    }

    /**
     * Gets the values the conditions of a field get: those of the object it is in, else those of the entity.
     * @param path - The path of the object, undefined for the entity itself.
     * @returns The values.
     */
    protected getEntity(path: string | undefined): Partial<object> {
        const values: unknown = path == undefined ? this.values() : EntityUtilities.getValueAtPath(this.values(), path);
        return typeof values === 'object' && values != undefined ? values : {};
    }
}