import { booleanAttribute, Component, computed, ErrorHandler, inject, input, InputSignal, InputSignalWithTransform, linkedSignal, output, OutputEmitterRef, Signal, signal, WritableSignal } from '@angular/core';
import { EntityClass, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { ENTITY_FORM_CONFIG, EntityFormComponent, EntityFormConfig, EntityFormMode } from '@service-soft/ngx-entity/form';
import { ENTITY_SERVICE, EntityAction, EntityActionConfirm, EntityService } from '@service-soft/ngx-entity/service';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { ErrorResponseBody, ValidationProblem } from 'zibri-contract';

import { EntityEditorActionView } from './entity-editor-action-view.model';
import { EntityEditorActionsComponent } from './entity-editor-actions.component';
import { EntityEditorChangesComponent } from './entity-editor-changes.component';
import { EntityEditorHeadingLevel } from './entity-editor-heading-level.type';
import { EntityEditorLeaveButton } from './entity-editor-leave-button.model';

/**
 * Creates or edits an entity: a heading, its form, and the buttons that save and cancel. Save is enabled once the user
 * changed a value, and a button next to it lists the fields they changed. Saving sends the values with
 * the service and emits the entity the server saved; the problems of values the server refused show at their fields,
 * any other error goes on to the ErrorHandler. The dialogs and pages of ngx-entity are built on it; use it for a page
 * of your own.
 */
@Component({
    selector: 'ngx-entity-editor',
    templateUrl: './entity-editor.component.html',
    imports: [FormComponent, EntityFormComponent, ButtonComponent, EntityEditorChangesComponent, EntityEditorActionsComponent],
    // the fields inside, like the table of a has-many relation, find the service of the entity they belong to.
    providers: [{ provide: ENTITY_SERVICE, useFactory: (): EntityService<object> => inject(EntityEditorComponent).service() }],
    host: { class: 'block' }
})
export class EntityEditorComponent<T extends object> {
    /**
     * The service that saves the entity.
     */
    readonly service: InputSignal<EntityService<T>> = input.required<EntityService<T>>();

    /**
     * The entity to edit, undefined to create one.
     */
    readonly entity: InputSignal<T | undefined> = input<T>();

    /**
     * The values a new entity starts with, on top of the defaults of its properties, like the joinColumn of the entity it
     * belongs to.
     */
    readonly createValues: InputSignal<Partial<T>> = input<Partial<T>>({});

    /**
     * The heading, the createTitle or editTitle of provideEntityFormConfig by default.
     */
    readonly title: InputSignal<string | undefined> = input<string>();

    /**
     * The level of the heading: 2 inside a dialog or below the heading of a page, 1 when it is the heading of the page.
     */
    readonly headingLevel: InputSignal<EntityEditorHeadingLevel> = input<EntityEditorHeadingLevel>(2);

    /**
     * Whether it only shows the entity, like for a user who may only read it: every field is read-only, and Cancel,
     * labelled closeLabel, is the only button besides Delete.
     */
    readonly readonly: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether a button asks to delete the entity, through deleteRequested. Only while it edits one.
     */
    readonly canDelete: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The properties the form leaves out, like ones a page of your own shows elsewhere.
     */
    readonly omit: InputSignal<string[]> = input<string[]>([]);

    /**
     * What else the user can do with the entity, as items of a menu at the heading, like sending an invoice. Only while
     * it edits one.
     */
    readonly actions: InputSignal<EntityAction<T>[]> = input<EntityAction<T>[]>([]);

    /**
     * Whether a button next to Save cancels, or closes while read-only. A page that has a back button of its own, like
     * the one of ngx-entity, leaves it out.
     */
    readonly showCancel: InputSignalWithTransform<boolean, unknown> = input(true, { transform: booleanAttribute });

    /**
     * Emits the entity the server saved.
     */
    readonly saved: OutputEmitterRef<T> = output<T>();

    /**
     * Emits when the user wants to delete the entity. Ask first, and delete it, like `EntityDialogService.delete` does.
     */
    readonly deleteRequested: OutputEmitterRef<T> = output<T>();

    /**
     * Emits when the user cancels. Ask whether to lose the changes before you leave, see hasUnsavedChanges.
     */
    readonly cancelled: OutputEmitterRef<void> = output();

    /**
     * Emits the entity as the server has it, once an action with `after: 'reload'` loaded it again.
     */
    readonly reloaded: OutputEmitterRef<T> = output<T>();

    /**
     * Emits the entity the action ran with, as the server has it, once an action with `after: 'close'` ran. Leave the
     * editor, like the dialog closes.
     */
    readonly closeRequested: OutputEmitterRef<T> = output<T>();

    /**
     * The texts of the editor.
     */
    protected readonly labels: EntityFormConfig = inject(ENTITY_FORM_CONFIG);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * The class of the entity.
     */
    protected readonly entityClass: Signal<EntityClass<T>> = computed(() => this.service().entity);

    /**
     * The entity it edits: the one it got, until an action loads it again.
     */
    private readonly current: WritableSignal<T | undefined> = linkedSignal(() => this.entity());

    /**
     * Whether it creates an entity or edits one.
     */
    protected readonly mode: Signal<EntityFormMode> = computed(() => this.entity() == undefined ? 'create' : 'update');

    /**
     * The heading.
     */
    protected readonly heading: Signal<string> = computed(() => {
        const title: string | undefined = this.title();
        if (title != undefined) {
            return title;
        }
        if (this.mode() === 'create') {
            return this.labels.createTitle;
        }
        return this.readonly() ? this.labels.viewTitle : this.labels.editTitle;
    });

    /**
     * The entity Delete asks for, none while it creates one or may not delete it.
     */
    protected readonly deletable: Signal<T | undefined> = computed(() => this.canDelete() ? this.current() : undefined);

    /**
     * The values the server has: the entity, or the defaults of a new one, until a field of the form replaces them with
     * the entity the server answered, like after undoing a change set.
     */
    private readonly original: WritableSignal<Partial<T>> = linkedSignal(() => {
        return this.current() ?? { ...EntityUtilities.resolveDefaults(this.entityClass()), ...this.createValues() };
    });

    /**
     * The values of the form, which start again with every entity it gets or a field replaces it with.
     */
    protected readonly value: WritableSignal<Partial<T>> = linkedSignal(() => this.original());

    /**
     * The problems of the values the server refused.
     */
    protected readonly problems: WritableSignal<ValidationProblem[]> = signal([]);

    /**
     * Whether the entity is being saved, or an action runs, which the buttons wait for.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * The actions of the entity it edits, each with whether it can be done.
     */
    protected readonly shownActions: Signal<EntityEditorActionView<T>[]> = computed(() => {
        const entity: T | undefined = this.current();
        return entity == undefined
            ? []
            : this.actions().map(action => ({ action, enabled: EntityUtilities.resolveCondition(action.enabled ?? true, entity) }));
    });
    // set once saved, so leaving afterwards asks nothing. It starts again with every entity it gets, like the values of
    // the form, so the entity a create answered, which it gets next, is no change.
    private readonly savedValue: WritableSignal<Partial<T> | undefined> = linkedSignal<T | undefined, Partial<T> | undefined>({
        source: this.current,
        computation: () => undefined
    });

    /**
     * The labels of the properties whose values the user changed and didn't save, in the order of the properties.
     */
    protected readonly changedLabels: Signal<string[]> = computed(() => {
        const changes: Partial<T> = EntityUtilities.resolveChanges(this.entityClass(), this.savedValue() ?? this.original(), this.value());
        return EntityUtilities.resolveProperties(this.entityClass())
            .filter(({ key }) => Reflect.has(changes, key))
            .map(({ metadata }) => metadata.displayName);
    });

    /**
     * The button that leaves the editor: Close while read-only, else Cancel. None when showCancel is false.
     */
    protected readonly leaveButton: Signal<EntityEditorLeaveButton | undefined> = computed(() => {
        if (!this.showCancel()) {
            return undefined;
        }
        return this.readonly()
            ? { label: this.labels.closeLabel, variant: 'filled' }
            : { label: this.labels.cancelLabel, variant: 'text' };
    });

    /**
     * Whether the user changed a value they didn't save.
     * @returns True when they did.
     */
    hasUnsavedChanges(): boolean {
        return this.changedLabels().length > 0;
    }

    /**
     * Takes the entity a field of the form replaced the values with as what the server has, so it is no unsaved change
     * and saving sends only what the user changes after it.
     * @param entity - The entity.
     */
    protected replace(entity: Partial<T>): void {
        this.original.set(entity);
        this.savedValue.set(undefined);
    }

    /**
     * Saves the entity and emits it, after asking when confirmCreate or confirmSave of provideEntityFormConfig say so.
     * The problems of values the server refused show at their fields; any other error goes on to the ErrorHandler.
     */
    protected async save(): Promise<void> {
        const service: EntityService<T> = this.service();
        const entity: T | undefined = this.current();
        // only waits when it asks, so saving starts right away otherwise.
        const asks: boolean = entity == undefined ? this.labels.confirmCreate : this.labels.confirmSave;
        if (asks && !await this.confirm(entity == undefined)) {
            return;
        }
        this.saving.set(true);
        try {
            // compared with what the server has, which a field may have replaced since the entity came in.
            const saved: T = entity == undefined
                ? await service.create(this.value())
                : await service.update({ ...entity, ...this.original() }, this.value());
            this.savedValue.set(this.value());
            this.saved.emit(saved);
        }
        catch (error) {
            const body: ErrorResponseBody | undefined = ErrorResponseUtilities.findErrorResponseBody(error);
            if (body?.problems == undefined || body.problems.length === 0) {
                throw error;
            }
            this.problems.set(body.problems);
        }
        finally {
            this.saving.set(false);
        }
    }

    /**
     * Runs an action with the entity as the server has it, after asking when it has a question. An error goes to the
     * ErrorHandler.
     * @param action - The action.
     */
    protected async runAction(action: EntityAction<T>): Promise<void> {
        const entity: T | undefined = this.current();
        if (entity == undefined) {
            return;
        }
        const confirm: EntityActionConfirm | undefined = action.confirm;
        if (confirm != undefined) {
            const data: ConfirmDialogData = {
                title: confirm.title,
                paragraphs: confirm.paragraphs ?? [],
                confirmButtonLabel: action.label,
                cancelButtonLabel: this.labels.confirmCancelLabel,
                confirmation: confirm.confirmation
            };
            if (await this.dialogService.open<boolean>(ConfirmDialogComponent, data).closed !== true) {
                return;
            }
        }
        this.saving.set(true);
        try {
            const runWith: T = { ...entity, ...this.original() };
            await action.run(runWith);
            await this.follow(action, runWith);
        }
        catch (error) {
            this.errorHandler.handleError(error);
        }
        finally {
            this.saving.set(false);
        }
    }

    // what the editor does once an action ran, see after of EntityAction.
    private async follow(action: EntityAction<T>, entity: T): Promise<void> {
        switch (action.after) {
            case 'reload': {
                const service: EntityService<T> = this.service();
                const reloaded: T = await service.resolveById(service.getId(entity));
                // the form starts again with it, as what the server has.
                this.current.set(reloaded);
                this.savedValue.set(undefined);
                this.reloaded.emit(reloaded);
                break;
            }
            case 'close': {
                this.closeRequested.emit(entity);
                break;
            }
            case undefined: {
                break;
            }
        }
    }

    private async confirm(creating: boolean): Promise<boolean> {
        const data: ConfirmDialogData = {
            title: creating ? this.labels.confirmCreateTitle : this.labels.confirmSaveTitle,
            paragraphs: this.labels.confirmParagraphs,
            confirmButtonLabel: this.labels.saveLabel,
            cancelButtonLabel: this.labels.confirmCancelLabel
        };
        return await this.dialogService.open<boolean>(ConfirmDialogComponent, data).closed === true;
    }
}