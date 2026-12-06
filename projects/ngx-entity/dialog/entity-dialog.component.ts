import { Component, computed, inject, signal, Signal, viewChild, WritableSignal } from '@angular/core';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { UnsavedChangesService } from '@service-soft/ngx-entity/unsaved-changes';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';

import { EntityDialogData } from './entity-dialog-data.model';

/**
 * The dialog that creates or edits an entity, with its editor. It closes with the entity the server saved, or that an
 * action changed. Internal to
 * the dialogs, see EntityDialogService.
 */
@Component({
    selector: 'ngx-entity-dialog',
    templateUrl: './entity-dialog.component.html',
    imports: [EntityEditorComponent]
})
export class EntityDialogComponent<T extends object> {
    private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService);

    private readonly editor: Signal<EntityEditorComponent<T>> = viewChild.required<EntityEditorComponent<T>>('editor');

    /**
     * Closes the dialog, with the entity once it is saved.
     */
    protected readonly dialogRef: DialogRef<T> = inject<DialogRef<T>>(DialogRef);

    /**
     * What the dialog got: the service, the entity to edit, and the heading.
     */
    protected readonly data: EntityDialogData<T> = inject<EntityDialogData<T>>(DIALOG_DATA);

    /**
     * The entity it edits, as the server has it once an action loaded it again.
     */
    protected readonly entity: WritableSignal<T | undefined> = signal(this.data.entity);

    /**
     * Whether the editor only shows the entity.
     */
    protected readonly readonly: Signal<boolean> = computed(() => {
        return EntityUtilities.resolveCondition(this.data.readonly, this.entity() ?? this.data.createValues);
    });

    /**
     * Whether the user may delete the entity, which only one it edits can be.
     */
    protected readonly canDelete: Signal<boolean> = computed(() => {
        const entity: T | undefined = this.entity();
        return entity != undefined && this.data.delete != undefined && EntityUtilities.resolveCondition(this.data.canDelete, entity);
    });

    /**
     * Closes the dialog without saving, after asking whether to lose the changes, if there are any. With the entity an
     * action loaded again, as it changed.
     */
    protected async cancel(): Promise<void> {
        if (!this.editor().hasUnsavedChanges() || await this.unsavedChanges.askToDiscard()) {
            const entity: T | undefined = this.entity();
            this.dialogRef.close(entity === this.data.entity ? undefined : entity);
        }
    }

    /**
     * Deletes the entity after asking, and closes the dialog once it is deleted.
     */
    protected async delete(): Promise<void> {
        const entity: T | undefined = this.entity();
        if (entity != undefined && await this.data.delete?.(entity) === true) {
            this.dialogRef.close();
        }
    }
}