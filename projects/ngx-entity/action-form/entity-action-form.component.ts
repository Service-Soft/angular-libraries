import { Component, ErrorHandler, inject, signal, WritableSignal } from '@angular/core';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { UnsavedChangesService } from '@service-soft/ngx-entity/unsaved-changes';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { BUTTON_CONFIG, ButtonColor, ButtonComponent } from '@service-soft/ui/button';
import { CALLOUT_CONFIG, CalloutComponent, CalloutTone } from '@service-soft/ui/callout';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { ErrorResponseBody, ValidationProblem } from 'zibri-contract';

import { EntityActionFormData } from './entity-action-form-data.model';

/**
 * The dialog that asks for the values of an action, and runs it with them. It closes with true once the action ran;
 * the problems of values the server refused show at their fields, any other error goes on to the ErrorHandler.
 * Internal to the actions: EntityActionService opens it, and loads it first.
 */
@Component({
    selector: 'ngx-entity-action-form',
    templateUrl: './entity-action-form.component.html',
    imports: [FormComponent, EntityFormComponent, ButtonComponent, CalloutComponent]
})
export class EntityActionFormComponent<A extends object> {
    /**
     * What the dialog got: the class of the values, the texts and what submitting does.
     */
    protected readonly data: EntityActionFormData<A> = inject<EntityActionFormData<A>>(DIALOG_DATA);

    /**
     * Closes the dialog, with whether the action ran.
     */
    protected readonly dialogRef: DialogRef<boolean> = inject<DialogRef<boolean>>(DialogRef);

    /**
     * The color of the submit button.
     */
    protected readonly submitColor: ButtonColor = this.data.submitColor ?? inject(BUTTON_CONFIG).color;

    /**
     * The tone of a box that names none.
     */
    protected readonly calloutTone: CalloutTone = inject(CALLOUT_CONFIG).tone;

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService);

    /**
     * The values of the form.
     */
    protected readonly value: WritableSignal<Partial<A>> = signal(this.data.values);

    /**
     * The problems of the values the server refused.
     */
    protected readonly problems: WritableSignal<ValidationProblem[]> = signal([]);

    /**
     * Whether the action runs, which the buttons wait for.
     */
    protected readonly running: WritableSignal<boolean> = signal(false);

    /**
     * Runs the action with the values, and closes once it ran.
     */
    protected async submit(): Promise<void> {
        this.running.set(true);
        try {
            if (await this.data.submit(this.value())) {
                this.dialogRef.close(true);
            }
        }
        catch (error) {
            const body: ErrorResponseBody | undefined = ErrorResponseUtilities.findErrorResponseBody(error);
            // handed on rather than thrown, like the editor does with the errors of saving: nothing awaits the submit.
            if (body?.problems == undefined || body.problems.length === 0) {
                this.errorHandler.handleError(error);
                return;
            }
            this.problems.set(body.problems);
        }
        finally {
            this.running.set(false);
        }
    }

    /**
     * Closes the dialog without running the action, after asking whether to lose the values the user changed, when the
     * action says so.
     */
    protected async cancel(): Promise<void> {
        const changed: boolean = Object.keys(EntityUtilities.resolveChanges(this.data.entity, this.data.values, this.value())).length > 0;
        if (!this.data.confirmDiscard || !changed || await this.unsavedChanges.askToDiscard()) {
            this.dialogRef.close(false);
        }
    }
}