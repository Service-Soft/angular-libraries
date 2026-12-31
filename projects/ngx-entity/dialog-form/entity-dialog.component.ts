import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, signal, Signal, viewChild, WritableSignal } from '@angular/core';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { UnsavedChangesService } from '@service-soft/ngx-entity/unsaved-changes';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';

import { EntityDialogData } from './entity-dialog-data.model';

// the inputs of the form that take the focus, not the buttons, as the hint beside a label is one.
const FIELD_SELECTOR: string = 'ngx-entity-form :is(input:not([type="hidden"]), select, textarea):not([disabled])';

/**
 * The dialog that creates or edits an entity, with its editor. It closes with the entity the server saved, or that an
 * action or a field changed. Internal to
 * the dialogs: open it with EntityDialogService, which loads it.
 */
@Component({
    selector: 'ngx-entity-dialog',
    templateUrl: './entity-dialog.component.html',
    imports: [EntityEditorComponent]
})
export class EntityDialogComponent<T extends object> {
    private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly destroyRef: DestroyRef = inject(DestroyRef);

    // readonly and canDelete may inject, like the permissions of the user.
    private readonly injector: Injector = inject(Injector);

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
        return EntityUtilities.resolveCondition(this.data.readonly, this.entity() ?? this.data.createValues, this.injector);
    });

    /**
     * Whether the user may delete the entity, which only one it edits can be.
     */
    protected readonly canDelete: Signal<boolean> = computed(() => {
        const entity: T | undefined = this.entity();
        return entity != undefined
            && this.data.delete != undefined
            && EntityUtilities.resolveCondition(this.data.canDelete, entity, this.injector);
    });

    constructor() {
        afterNextRender(() => this.focusFirstField());
    }

    /**
     * Closes the dialog without saving, after asking whether to lose the changes, if there are any. With the entity an
     * action loaded again, as it changed, or loaded again now, once a field saved a change on the server right away.
     */
    protected async cancel(): Promise<void> {
        if (this.editor().hasUnsavedChanges() && !await this.unsavedChanges.askToDiscard()) {
            return;
        }
        const entity: T | undefined = this.entity();
        if (entity != undefined && this.editor().changedByFields()) {
            // the entity may show what the field changed, like the number of its other entities
            this.dialogRef.close(await this.data.service.resolveById(this.data.service.getId(entity)));
            return;
        }
        this.dialogRef.close(entity === this.data.entity ? undefined : entity);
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

    // the dialog focuses what it finds as it opens, which is the cancel button while the fields still load, so the first
    // field takes the focus once it rendered, unless the user did something in the dialog since. One that only shows
    // the entity keeps the focus where the dialog put it.
    private focusFirstField(): void {
        if (this.readonly()) {
            return;
        }
        let userActed: boolean = false;
        const act: () => void = () => userActed = true;
        const focus: () => boolean = () => {
            const field: HTMLElement | null = this.element.querySelector<HTMLElement>(FIELD_SELECTOR);
            if (field != undefined && !userActed) {
                field.focus();
            }
            return field != undefined;
        };
        if (focus()) {
            return;
        }
        const stopListening: () => void = () => {
            this.element.removeEventListener('keydown', act);
            this.element.removeEventListener('pointerdown', act);
        };
        const observer: MutationObserver = new MutationObserver(() => {
            if (focus()) {
                observer.disconnect();
                stopListening();
            }
        });
        this.element.addEventListener('keydown', act);
        this.element.addEventListener('pointerdown', act);
        observer.observe(this.element, { childList: true, subtree: true });
        this.destroyRef.onDestroy(() => {
            observer.disconnect();
            stopListening();
        });
    }
}