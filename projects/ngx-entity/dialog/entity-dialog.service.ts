import { inject, Injectable } from '@angular/core';
import type { EntityDialogData } from '@service-soft/ngx-entity/dialog-form';
import { ENTITY_FORM_CONFIG, EntityFormConfig } from '@service-soft/ngx-entity/form';
import { EntityService } from '@service-soft/ngx-entity/service';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService, DialogRef } from '@service-soft/ui/dialog';
import { SnackbarService } from '@service-soft/ui/snackbar';
import { FilterConfig, OrderConfig } from 'zibri-contract';

import { EntityDialogConfig } from './entity-dialog-config.model';
import { ENTITY_DIALOG_CONFIG } from './entity-dialog-config.provider';
import { EntityDialogCreateOptions } from './entity-dialog-create-options.model';
import { EntityDialogDeleteOptions } from './entity-dialog-delete-options.model';
import { EntityDialogEditOptions } from './entity-dialog-edit-options.model';
import { EntityDialogFormOptions } from './entity-dialog-form-options.model';

/**
 * Creates, edits and deletes entities in dialogs: a form that saves with the service of the entity, and a question
 * before deleting one. The one injected below provideEntityDialogConfig opens its dialogs with that config.
 */
@Injectable({ providedIn: 'root' })
export class EntityDialogService {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly config: EntityDialogConfig = inject(ENTITY_DIALOG_CONFIG);

    private readonly formConfig: EntityFormConfig = inject(ENTITY_FORM_CONFIG);

    private readonly snackbarService: SnackbarService = inject(SnackbarService);

    /**
     * Opens the form of a new entity, which the service creates when the user saves.
     * @param service - The service of the entity.
     * @param options - The heading, instead of the createTitle of provideEntityFormConfig, the values it starts with, what
     * it is created below, and its size, instead of the one of provideEntityDialogConfig.
     * @returns The entity the server created, or undefined when the user closed the dialog without saving.
     */
    async create<T extends object, S = unknown>(
        service: EntityService<T, FilterConfig<T>, OrderConfig<T>, S>,
        options: EntityDialogCreateOptions<T, S> = {}
    ): Promise<T | undefined> {
        const data: EntityDialogData<T> = {
            service,
            entity: undefined,
            title: options.title,
            createValues: options.values ?? {},
            scope: options.scope,
            readonly: false,
            canDelete: false,
            delete: undefined,
            actions: [],
            savingLabel: options.savingLabel,
            saveLabel: options.saveLabel,
            confirm: options.confirm
        };
        return await this.openForm(data, options);
    }

    /**
     * Opens the form of an entity, which the service saves when the user saves, with the values that changed. With
     * `readonly`, it only shows the entity; with `canDelete`, a button deletes it, after asking. A service with
     * `loadBeforeEdit` loads the entity again before the dialog opens, and what that throws is thrown.
     * @param service - The service of the entity.
     * @param entity - The entity.
     * @param options - The heading, instead of the editTitle or viewTitle of provideEntityFormConfig, what the user may
     * do, and its size, instead of the one of provideEntityDialogConfig.
     * @returns The entity as the server saved it, or as an action with `after` ran with it or loaded it again, or loaded
     * again after a field saved a change right away, like the table of a has-many relation, see EntityServerChanges, or
     * undefined when the user closed the dialog without any of them or deleted the entity.
     */
    async edit<T extends object>(service: EntityService<T>, entity: T, options: EntityDialogEditOptions<T> = {}): Promise<T | undefined> {
        const current: T = service.loadBeforeEdit ? await service.resolveById(service.getId(entity)) : entity;
        const data: EntityDialogData<T> = {
            service,
            entity: current,
            title: typeof options.title === 'function' ? options.title(current) : options.title,
            createValues: {},
            scope: undefined,
            readonly: options.readonly ?? false,
            canDelete: options.canDelete ?? false,
            delete: async shown => {
                const deleted: boolean = await this.delete(service, shown, {
                    title: options.deleteTitle,
                    paragraphs: options.deleteParagraphs
                });
                if (deleted) {
                    options.deleted?.(shown);
                }
                return deleted;
            },
            actions: options.actions ?? [],
            savingLabel: options.savingLabel,
            saveLabel: options.saveLabel,
            confirm: options.confirm
        };
        return await this.openForm(data, options, options.opened);
    }

    /**
     * Asks whether to delete an entity, and deletes it with the service when the user confirms: right away, when
     * confirmDelete of provideEntityDialogConfig is false, and once they checked deleteConfirmation, when it has one.
     * The question waits for the deletion, with a spinner in its button, and stays open when the server refuses it,
     * whose error goes to the ErrorHandler.
     * @param service - The service of the entity.
     * @param entity - The entity.
     * @param options - The question and the text below it, or functions of the entity that make them, instead of the
     * deleteTitle and deleteParagraphs of the config.
     * @returns Whether it was deleted.
     */
    async delete<T extends object>(service: EntityService<T>, entity: T, options: EntityDialogDeleteOptions<T> = {}): Promise<boolean> {
        const deleted: boolean = await this.confirmDelete(service, entity, options);
        if (deleted && this.formConfig.notifyChanges) {
            this.snackbarService.open(this.formConfig.deletedMessage);
        }
        return deleted;
    }

    private async confirmDelete<T extends object>(
        service: EntityService<T>,
        entity: T,
        options: EntityDialogDeleteOptions<T>
    ): Promise<boolean> {
        if (!this.config.confirmDelete) {
            await service.delete(entity);
            return true;
        }
        const { title, paragraphs } = options;
        const data: ConfirmDialogData = {
            title: (typeof title === 'function' ? title(entity) : title) ?? this.config.deleteTitle,
            paragraphs: (typeof paragraphs === 'function' ? paragraphs(entity) : paragraphs) ?? this.config.deleteParagraphs,
            confirmButtonLabel: this.config.deleteLabel,
            cancelButtonLabel: this.config.keepLabel,
            confirmButtonColor: 'error',
            confirmation: this.config.deleteConfirmation,
            run: async () => await service.delete(entity)
        };
        return await this.dialogService.open<boolean>(ConfirmDialogComponent, data).closed === true;
    }

    // escape doesn't close it: the cancel button asks before the changes are lost. The form is loaded only now, as
    // provideEntityDialogConfig provides this service wherever a config is, which shouldn't load the editor.
    private async openForm<T extends object>(
        data: EntityDialogData<T>,
        options: EntityDialogFormOptions,
        opened?: () => void
    ): Promise<T | undefined> {
        const { EntityDialogComponent } = await import('@service-soft/ngx-entity/dialog-form');
        const dialogRef: DialogRef<T> = this.dialogService.open<T>(EntityDialogComponent, data, {
            closeOnEscape: false,
            size: options.size ?? this.config.size,
            fullHeight: options.fullHeight ?? this.config.fullHeight,
            injector: options.injector
        });
        opened?.();
        return await dialogRef.closed;
    }
}