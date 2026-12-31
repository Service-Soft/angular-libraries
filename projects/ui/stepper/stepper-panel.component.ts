import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, ElementRef, inject, input, InputSignal, InputSignalWithTransform, output, OutputEmitterRef, Signal } from '@angular/core';
import { ButtonComponent } from '@service-soft/ui/button';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingLevel } from '@service-soft/ui/heading';
import { SpinnerComponent } from '@service-soft/ui/spinner';

import { StepperHeadingComponent } from './stepper-heading.component';
import { StepperStepView } from './stepper-step-view.model';

/**
 * The content of a step of ui-stepper with the buttons back and on, in a native form: its submit button goes on, which
 * the browser only lets through once the controls of the step are valid, and ui-form shows their errors and focuses
 * the first invalid one. A step without `form` has the buttons without a form, which go on without checking; without
 * `buttons`, it only shows its content, which the app moves on from. Hidden while it isn't the current step, not
 * removed, so the step keeps its state.
 */
@Component({
    selector: 'ui-stepper-panel',
    templateUrl: './stepper-panel.component.html',
    imports: [NgTemplateOutlet, ButtonComponent, FormComponent, SpinnerComponent, StepperHeadingComponent],
    host: {
        class: 'contents'
    }
})
export class StepperPanelComponent {
    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * The step.
     */
    readonly step: InputSignal<StepperStepView> = input.required<StepperStepView>();

    /**
     * Whether the name of the step is the heading above its content, as it isn't in the list of the steps.
     */
    readonly showsHeading: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether the step has the buttons back and on, or only shows its content, which the app moves on from.
     */
    readonly buttons: InputSignalWithTransform<boolean, unknown> = input(true, { transform: booleanAttribute });

    /**
     * The level of the heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The tailwind classes of the heading.
     */
    readonly headingClasses: InputSignal<string> = input.required<string>();

    /**
     * The text of the button back.
     */
    readonly backLabel: InputSignal<string> = input.required<string>();

    /**
     * The text of the button that goes on.
     */
    readonly nextLabel: InputSignal<string> = input.required<string>();

    /**
     * The text of the button of the last step.
     */
    readonly finishLabel: InputSignal<string> = input.required<string>();

    /**
     * Whether the check before going on runs, which the button that goes on shows.
     */
    readonly busy: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * What screen readers call the spinner of the busy button.
     */
    readonly busyLabel: InputSignal<string> = input.required<string>();

    /**
     * Why the step didn't go on, which shows below the button that goes on, or undefined.
     */
    readonly error: InputSignal<string | undefined> = input<string>();

    /**
     * Emits when the user goes on, once the controls of the step are valid.
     */
    readonly next: OutputEmitterRef<void> = output();

    /**
     * Emits when the user goes back.
     */
    readonly back: OutputEmitterRef<void> = output();

    /**
     * The id of the error below the submit button, which describes it.
     */
    protected readonly errorId: Signal<string> = computed(() => `${this.step().headingId}-error`);

    /**
     * The text of the submit button: the submitLabel of the step, else finish on the last step and next on the others.
     */
    protected readonly submitLabel: Signal<string> = computed(() => {
        return this.step().step.submitLabel() ?? (this.step().isLast ? this.finishLabel() : this.nextLabel());
    });

    /**
     * Submits the form of the step, as its submit button does: the browser checks its controls, which show their errors
     * and focus the first invalid one, and only emits next once they are valid. A step without a form goes on.
     * @returns Whether the controls were valid, so next was emitted.
     */
    submit(): boolean {
        // without a form of its own there is nothing to check, and a form it holds is not the one of the step
        if (!this.step().step.form()) {
            this.next.emit();
            return true;
        }
        const form: HTMLFormElement | null = this.element.querySelector('form');
        // the check fires invalid for each invalid control, as a submit does, so they show their errors
        if (form?.checkValidity() !== true) {
            return false;
        }
        form.requestSubmit();
        return true;
    }
}