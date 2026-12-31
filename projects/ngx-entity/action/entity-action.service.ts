import { ErrorHandler, inject, Injectable, Injector, runInInjectionContext } from '@angular/core';
import type { EntityActionFormData } from '@service-soft/ngx-entity/action-form';
import { EntityAction, EntityActionBase, EntityActionConfirm, EntityClass, EntityFormAction, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { ENTITY_FORM_CONFIG, EntityFormConfig } from '@service-soft/ngx-entity/form';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';

/**
 * Runs the actions of an entity: asks for the values of an action with a form, asks its question, and runs it. Not a
 * singleton: provide it in the component that runs actions, so its dialogs and texts are the ones of that part of the
 * app.
 */
@Injectable()
export class EntityActionService {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly labels: EntityFormConfig = inject(ENTITY_FORM_CONFIG);

    // the actions, their texts, questions and forms, and the defaults of the properties of a form may inject.
    private readonly injector: Injector = inject(Injector);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * Runs an action with an entity: an action with a form asks for its values first, in a dialog that stays open until
     * the action ran or the user cancels, and one with a question asks it, after the form. The question of an action
     * without a form waits for it, with a spinner in its button, and stays open when it fails. An error of an action
     * without a form, or of loading the class of a form, goes to the ErrorHandler.
     * @param action - The action.
     * @param entity - The entity, as the server has it.
     * @returns Whether it ran, false when the user cancelled or it failed.
     */
    async run<T>(action: EntityAction<T>, entity: T): Promise<boolean> {
        try {
            return 'withForm' in action
                ? await action.withForm(formAction => this.runWithForm(formAction, entity))
                : await this.confirm(action, entity, async () => await runInInjectionContext(this.injector, () => action.run(entity)));
        }
        catch (error) {
            this.errorHandler.handleError(error);
            return false;
        }
    }

    // escape doesn't close it, which would lose the values. The form is loaded only now, so the pages that only show
    // actions don't load it.
    private async runWithForm<T, A extends object>(action: EntityFormAction<T, A>, entity: T): Promise<boolean> {
        const entityClass: EntityClass<A> = await runInInjectionContext(this.injector, action.form.entity);
        const label: string = EntityUtilities.resolveActionLabel(action.label, entity, this.injector);
        const data: EntityActionFormData<A> = {
            entity: entityClass,
            title: action.form.title ?? label,
            paragraphs: action.form.paragraphs ?? [],
            values: { ...EntityUtilities.resolveDefaults(entityClass, this.injector), ...this.resolveFormValues(action, entity) },
            submitLabel: label,
            submitColor: action.form.color,
            callouts: action.form.callouts ?? [],
            cancelLabel: this.labels.cancelLabel,
            confirmDiscard: action.form.confirmDiscard ?? this.labels.confirmDiscardActionForm,
            submit: async values => {
                if (!await this.confirm(action, entity)) {
                    return false;
                }
                await runInInjectionContext(this.injector, () => action.run(entity, values));
                return true;
            }
        };
        const { EntityActionFormComponent } = await import('@service-soft/ngx-entity/action-form');
        return await this.dialogService.open<boolean>(EntityActionFormComponent, data, { closeOnEscape: false, injector: this.injector })
            .closed === true;
    }

    // true right away for an action without a question for the entity, once a run ran. The question runs it itself, with
    // a spinner in its button, and stays open when it fails. An action with a form runs after it instead, as the form
    // shows the problems of the server at its fields.
    private async confirm<T>(action: EntityActionBase<T>, entity: T, run?: () => Promise<unknown>): Promise<boolean> {
        const confirm: EntityActionConfirm | undefined = EntityUtilities.resolveActionConfirm(action.confirm, entity, this.injector);
        if (confirm == undefined) {
            await run?.();
            return true;
        }
        const data: ConfirmDialogData = {
            title: confirm.title,
            paragraphs: confirm.paragraphs ?? [],
            confirmButtonLabel: EntityUtilities.resolveActionLabel(action.label, entity, this.injector),
            cancelButtonLabel: confirm.cancelLabel ?? this.labels.confirmCancelLabel,
            confirmation: confirm.confirmation,
            confirmButtonColor: confirm.color,
            run
        };
        return await this.dialogService.open<boolean>(ConfirmDialogComponent, data).closed === true;
    }

    private resolveFormValues<T, A extends object>(action: EntityFormAction<T, A>, entity: T): Partial<A> {
        const values: ((entity: T) => Partial<A>) | undefined = action.form.values;
        return values == undefined ? {} : runInInjectionContext(this.injector, () => values(entity));
    }
}