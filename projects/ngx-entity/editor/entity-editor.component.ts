import { booleanAttribute, Component, computed, ErrorHandler, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, output, OutputEmitterRef, Signal, signal, WritableSignal } from '@angular/core';
import { EntityActionService } from '@service-soft/ngx-entity/action';
import { EntityAction, EntityActionConfirm, EntityClass, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { EntityServerChanges } from '@service-soft/ngx-entity/field-base';
import { ENTITY_FORM_CONFIG, EntityFormComponent, EntityFormConfig, EntityFormConflict, EntityFormMode } from '@service-soft/ngx-entity/form';
import { ENTITY_SERVICE, EntityService } from '@service-soft/ngx-entity/service';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent } from '@service-soft/ui/heading';
import { SnackbarService } from '@service-soft/ui/snackbar';
import { ErrorResponseBody, ValidationProblem } from 'zibri-contract';

import { EntityEditorActionView } from './entity-editor-action-view.model';
import { EntityEditorActionsComponent } from './entity-editor-actions.component';
import { EntityEditorChangesComponent } from './entity-editor-changes.component';
import { EntityEditorHeadingLevel } from './entity-editor-heading-level.type';
import { EntityEditorLeaveButton } from './entity-editor-leave-button.model';
import { EntityEditorMerge } from './entity-editor-merge.model';
import { EntityEditorUtilities } from './entity-editor.utilities';

/**
 * The entity a form shows: which one, and its values as the server has them.
 */
type EntityEditorSource<T> = {
    /**
     * The id of the entity, undefined for a new one.
     */
    id: string | undefined,
    /**
     * The values as the server has them.
     */
    original: Partial<T>
};

/**
 * Creates or edits an entity: a heading, its form, and the buttons that save and cancel. Save is enabled once the user
 * changed a value, and a button next to it lists the fields they changed. Saving sends the values with
 * the service and emits the entity the server saved; the problems of values the server refused show at their fields,
 * any other error goes on to the ErrorHandler. Give it the entity again when it changes on the server, like by
 * someone else: the values the user changed stay, the others show what was saved, and a value both changed shows what
 * was saved meanwhile at its field, with a button that takes it. The dialogs and pages of ngx-entity are built on it; use it for a page
 * of your own.
 */
@Component({
    selector: 'ngx-entity-editor',
    templateUrl: './entity-editor.component.html',
    imports: [
        FormComponent,
        EntityFormComponent,
        ButtonComponent,
        HeadingComponent,
        EntityEditorChangesComponent,
        EntityEditorActionsComponent
    ],
    // the fields inside, like the table of a has-many relation, find the service of the entity they belong to.
    // the actions run with the dialogs and texts of the part of the app the editor is in. The fields note what they
    // save themselves.
    providers: [
        { provide: ENTITY_SERVICE, useFactory: (): EntityService<object> => inject(EntityEditorComponent).service() },
        EntityActionService,
        EntityServerChanges
    ],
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
     * What a new entity is created below, like `{ projectId: project.id }`, for resolveCollectionUrl of the service.
     */
    readonly scope: InputSignal<unknown> = input<unknown>();

    /**
     * The heading, the createTitle or editTitle of provideEntityFormConfig by default.
     */
    readonly title: InputSignal<string | undefined> = input<string>();

    /**
     * The level of the heading: 2 inside a dialog or below the heading of a page, 1 when it is the heading of the page.
     */
    readonly headingLevel: InputSignal<EntityEditorHeadingLevel> = input<EntityEditorHeadingLevel>(2);

    /**
     * Whether it shows its heading. A page whose own heading names the entity, like above the tab the editor is on,
     * leaves it out.
     */
    readonly showHeading: InputSignalWithTransform<boolean, unknown> = input(true, { transform: booleanAttribute });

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
     * What shows next to the buttons while the entity is saved, like 'Testing the connection…' where the server tests
     * what it is sent first. The savingLabel of provideEntityFormConfig by default, 'Saving…'.
     */
    readonly savingLabel: InputSignal<string | undefined> = input<string>();

    /**
     * The label of the button that saves, like 'Post entry', which also confirms the question before saving. The
     * saveLabel of provideEntityFormConfig by default, 'Save'.
     */
    readonly saveLabel: InputSignal<string | undefined> = input<string>();

    /**
     * The question before saving, like 'Post this entry?' for an entity that can't be changed once it is saved. Asked
     * whatever confirmCreate and confirmSave of provideEntityFormConfig say, which ask their own question otherwise.
     */
    readonly confirm: InputSignal<EntityActionConfirm | undefined> = input<EntityActionConfirm>();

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

    private readonly serverChanges: EntityServerChanges = inject(EntityServerChanges);

    /**
     * Whether a field saved a change on the server right away, without Save, like the table of a has-many relation.
     */
    readonly changedByFields: Signal<boolean> = this.serverChanges.changed;

    private readonly actionService: EntityActionService = inject(EntityActionService);

    // the functions of the properties run in it, like a default the app configures.
    private readonly injector: Injector = inject(Injector);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly snackbarService: SnackbarService = inject(SnackbarService);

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
     * Whether the row of the heading shows: with the heading, or with the actions.
     */
    protected readonly headerShown: Signal<boolean> = computed(() => this.showHeading() || this.shownActions().length > 0);

    /**
     * The entity Delete asks for, none while it creates one or may not delete it.
     */
    protected readonly deletable: Signal<T | undefined> = computed(() => this.canDelete() ? this.current() : undefined);

    /**
     * The values the server has: the entity, or the defaults of a new one, until a field of the form replaces them with
     * the entity the server answered, like after undoing a change set, or the entity is saved.
     */
    private readonly original: WritableSignal<Partial<T>> = linkedSignal(() => {
        return this.current() ?? { ...EntityUtilities.resolveDefaults(this.entityClass(), this.injector), ...this.createValues() };
    });

    // which entity the form shows, and what the server has of it.
    private readonly source: Signal<EntityEditorSource<T>> = computed(() => {
        const entity: T | undefined = this.current();
        return { id: entity == undefined ? undefined : this.service().findId(entity), original: this.original() };
    });

    // the values start again with every other entity. When the one it edits changed on the server, like by someone
    // else, the values the user changed stay and the others are the ones the server has now.
    private readonly merge: WritableSignal<EntityEditorMerge<T>> = linkedSignal<EntityEditorSource<T>, EntityEditorMerge<T>>({
        source: this.source,
        computation: (source, previous) => {
            return previous == undefined || previous.source.id !== source.id
                ? { value: source.original, conflicts: [] }
                : EntityEditorUtilities.resolveMerge(this.entityClass(), previous.source.original, previous.value, source.original);
        }
    });

    /**
     * The values of the form.
     */
    protected readonly value: Signal<Partial<T>> = computed(() => this.merge().value);

    /**
     * The values the user changed that someone else saved differently meanwhile, until the user changes them again.
     */
    protected readonly conflicts: Signal<EntityFormConflict<T>[]> = computed(() => {
        const original: Partial<T> = this.original();
        return EntityEditorUtilities.findOpenConflicts(this.merge()).map(({ key, theirs }) => ({ key, value: theirs, entity: original }));
    });

    /**
     * The problems of the values the server refused.
     */
    protected readonly problems: WritableSignal<ValidationProblem[]> = signal([]);

    /**
     * Whether the entity is being saved, which Save shows.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * Whether an action runs, which the button of the actions shows.
     */
    protected readonly running: WritableSignal<boolean> = signal(false);

    /**
     * Whether the entity is being saved or an action runs, which the other buttons wait for.
     */
    protected readonly busy: Signal<boolean> = computed(() => this.saving() || this.running());

    /**
     * The label of the button that saves.
     */
    protected readonly submitLabel: Signal<string> = computed(() => this.saveLabel() ?? this.labels.saveLabel);

    /**
     * What the editor says while it saves, which screen readers announce, or nothing.
     */
    protected readonly savingStatus: Signal<string> = computed(() => this.saving() ? this.savingLabel() ?? this.labels.savingLabel : '');

    /**
     * The actions of the entity it edits, each with whether it can be done.
     */
    protected readonly shownActions: Signal<EntityEditorActionView<T>[]> = computed(() => {
        const entity: T | undefined = this.current();
        return entity == undefined
            ? []
            : this.actions()
                .filter(action => EntityUtilities.resolveCondition(action.shown ?? true, entity, this.injector))
                .map(action => ({
                    action,
                    enabled: EntityUtilities.resolveCondition(action.enabled ?? true, entity, this.injector),
                    label: EntityUtilities.resolveActionLabel(action.label, entity, this.injector)
                }));
    });
    // set once created, so leaving afterwards asks nothing. It starts again with every entity it gets, so the entity a
    // create answered, which it gets next, is no change. Saving an entity takes what was saved as the original instead.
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
            .map(({ metadata }) => EntityUtilities.resolveText(metadata.displayName, this.injector));
    });

    /**
     * Whether the changed fields are listed: while an entity is edited, and not while it is saved.
     */
    // not while creating: everything a new entity has is a change, so listing the fields would say nothing
    protected readonly changesShown: Signal<boolean> = computed(() => this.mode() === 'update' && !this.saving());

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
     * Takes the values of the form the user changed.
     * @param value - The values.
     */
    protected setValue(value: Partial<T>): void {
        this.merge.update(merge => ({ ...merge, value }));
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
     * Saves the entity and emits it, after asking with confirm, or when confirmCreate or confirmSave of
     * provideEntityFormConfig say so.
     * The problems of values the server refused show at their fields; any other error goes on to the ErrorHandler.
     */
    protected async save(): Promise<void> {
        const service: EntityService<T> = this.service();
        const entity: T | undefined = this.current();
        // only waits when it asks, so saving starts right away otherwise.
        const confirm: EntityActionConfirm | undefined = this.confirm();
        const asks: boolean = confirm != undefined || (entity == undefined ? this.labels.confirmCreate : this.labels.confirmSave);
        if (asks && !await this.resolveConfirmed(entity == undefined, confirm)) {
            return;
        }
        this.saving.set(true);
        try {
            // compared with what the server has, which a field may have replaced since the entity came in.
            const saved: T = entity == undefined
                ? await service.create(this.value(), this.scope())
                : await service.update({ ...entity, ...this.original() }, this.value());
            if (entity == undefined) {
                this.savedValue.set(this.value());
            }
            else {
                // what the server saved is what it has now, so the entity it gets next, which is the same, changes
                // nothing, and a value the server saved differently from how it was sent, like trimmed, is no conflict.
                const original: Partial<T> = { ...this.original(), ...saved };
                this.original.set(original);
                this.merge.set({ value: original, conflicts: [] });
            }
            if (this.labels.notifyChanges) {
                this.snackbarService.open(entity == undefined ? this.labels.createdMessage : this.labels.savedMessage);
            }
            this.saved.emit(saved);
        }
        catch (error) {
            const body: ErrorResponseBody | undefined = ErrorResponseUtilities.findErrorResponseBody(error);
            // handed on rather than thrown: nothing awaits the submit, so a thrown error would only reach the
            // ErrorHandler of an app that listens for unhandled rejections, as the actions below hand theirs on
            if (body?.problems == undefined || body.problems.length === 0) {
                this.errorHandler.handleError(error);
                return;
            }
            this.problems.set(body.problems);
        }
        finally {
            this.saving.set(false);
        }
    }

    /**
     * Runs an action with the entity as the server has it, after its form and its question, when it has them. An error
     * goes to the ErrorHandler.
     * @param action - The action.
     */
    protected async runAction(action: EntityAction<T>): Promise<void> {
        const entity: T | undefined = this.current();
        if (entity == undefined) {
            return;
        }
        this.running.set(true);
        try {
            const runWith: T = { ...entity, ...this.original() };
            if (await this.actionService.run(action, runWith)) {
                await this.follow(action, runWith);
            }
        }
        catch (error) {
            this.errorHandler.handleError(error);
        }
        finally {
            this.running.set(false);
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

    private async resolveConfirmed(creating: boolean, confirm: EntityActionConfirm | undefined): Promise<boolean> {
        const data: ConfirmDialogData = confirm == undefined
            ? {
                title: creating ? this.labels.confirmCreateTitle : this.labels.confirmSaveTitle,
                paragraphs: this.labels.confirmParagraphs,
                confirmButtonLabel: this.submitLabel(),
                cancelButtonLabel: this.labels.confirmCancelLabel
            }
            : {
                title: confirm.title,
                paragraphs: confirm.paragraphs ?? [],
                confirmButtonLabel: this.submitLabel(),
                cancelButtonLabel: confirm.cancelLabel ?? this.labels.confirmCancelLabel,
                confirmation: confirm.confirmation,
                confirmButtonColor: confirm.color
            };
        return await this.dialogService.open<boolean>(ConfirmDialogComponent, data).closed === true;
    }
}