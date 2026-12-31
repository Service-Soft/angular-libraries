import { booleanAttribute, Component, input, InputSignal, InputSignalWithTransform, Signal, TemplateRef, viewChild } from '@angular/core';

/**
 * One step of ui-stepper: its label in the list of steps and as the heading of its content, and its content, which
 * shows while it is the current step.
 */
@Component({
    selector: 'ui-step',
    templateUrl: './step.component.html',
    host: {
        // the content renders in the panel of ui-stepper, so the element itself takes no space
        class: 'hidden'
    }
})
export class StepComponent {
    /**
     * The name of the step, like 'Choose a car'.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * The text of the button that goes on from the step, in place of the nextLabel or the finishLabel of ui-stepper, like
     * 'Pay' on the step that pays. Undefined for those.
     */
    readonly submitLabel: InputSignal<string | undefined> = input<string>();

    /**
     * Whether the content of the step is a form, which the browser checks before the stepper goes on. False for a step
     * without fields of its own that holds a form of its own, like one that uploads a file right away: its buttons go on
     * without checking. True by default.
     */
    readonly form: InputSignalWithTransform<boolean, unknown> = input(true, { transform: booleanAttribute });

    /**
     * The content of the step, which ui-stepper renders in its panel.
     */
    readonly content: Signal<TemplateRef<unknown>> = viewChild.required<TemplateRef<unknown>>('content');
}