import { inject, Injectable } from '@angular/core';
import { EntityService } from '@service-soft/ngx-entity/service';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';

import { EntityDialogConfig } from './entity-dialog-config.model';
import { ENTITY_DIALOG_CONFIG } from './entity-dialog-config.provider';
import { EntityDialogCreateOptions } from './entity-dialog-create-options.model';
import { EntityDialogData } from './entity-dialog-data.model';
import { EntityDialogEditOptions } from './entity-dialog-edit-options.model';
import { EntityDialogOptions } from './entity-dialog-options.model';
import { EntityDialogComponent } from './entity-dialog.component';

/**
 * Creates, edits and deletes entities in dialogs: a form that saves with the service of the entity, and a question
 * before deleting one.
 */
@Injectable({ providedIn: 'root' })
export class EntityDialogService {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly config: EntityDialogConfig = inject(ENTITY_DIALOG_CONFIG);

    /**
     * Opens the form of a new entity, which the service creates when the user saves.
     * @param service - The service of the entity.
     * @param options - The heading, instead of the createTitle of provideEntityFormConfig, and the values it starts with.
     * @returns The entity the server created, or undefined when the user closed the dialog without saving.
     */
    async create<T extends object>(service: EntityService<T>, options: EntityDialogCreateOptions<T> = {}): Promise<T | undefined> {
        const data: EntityDialogData<T> = {
            service,
            entity: undefined,
            title: options.title,
            createValues: options.values ?? {},
            readonly: false,
            canDelete: false,
            delete: undefined,
            actions: []
        };
        return await this.openForm(data);
    }

    /**
     * Opens the form of an entity, which the service saves when the user saves, with the values that changed. With
     * `readonly`, it only shows the entity; with `canDelete`, a button deletes it, after asking.
     * @param service - The service of the entity.
     * @param entity - The entity.
     * @param options - The heading, instead of the editTitle or viewTitle of provideEntityFormConfig, and what the user may
     * do.
     * @returns The entity as the server saved it, or as an action with `after` ran with it or loaded it again, or
     * undefined when the user closed the dialog without either or deleted the entity.
     */
    async edit<T extends object>(service: EntityService<T>, entity: T, options: EntityDialogEditOptions<T> = {}): Promise<T | undefined> {
        const data: EntityDialogData<T> = {
            service,
            entity,
            title: typeof options.title === 'function' ? options.title(entity) : options.title,
            createValues: {},
            readonly: options.readonly ?? false,
            canDelete: options.canDelete ?? false,
            delete: async current => await this.delete(service, current),
            actions: options.actions ?? []
        };
        return await this.openForm(data);
    }

    /**
     * Asks whether to delete an entity, and deletes it with the service when the user confirms: right away, when
     * confirmDelete of provideEntityDialogConfig is false, and once they checked deleteConfirmation, when it has one.
     * @param service - The service of the entity.
     * @param entity - The entity.
     * @param options - The question, instead of the deleteTitle of the config.
     * @returns Whether it was deleted.
     */
    async delete<T extends object>(service: EntityService<T>, entity: T, options: EntityDialogOptions = {}): Promise<boolean> {
        const data: ConfirmDialogData = {
            title: options.title ?? this.config.deleteTitle,
            paragraphs: this.config.deleteParagraphs,
            confirmButtonLabel: this.config.deleteLabel,
            cancelButtonLabel: this.config.keepLabel,
            confirmButtonColor: 'error',
            confirmation: this.config.deleteConfirmation
        };
        if (this.config.confirmDelete && await this.dialogService.open<boolean>(ConfirmDialogComponent, data).closed !== true) {
            return false;
        }
        await service.delete(entity);
        return true;
    }

    // escape doesn't close it: the cancel button asks before the changes are lost.
    private async openForm<T extends object>(data: EntityDialogData<T>): Promise<T | undefined> {
        return await this.dialogService.open<T>(EntityDialogComponent, data, { closeOnEscape: false, size: 'lg' }).closed;
    }
}