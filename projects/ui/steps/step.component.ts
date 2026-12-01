import { Component, computed, inject, input, InputSignal, Signal } from '@angular/core';

import { StepsContext } from './steps-context.model';
import { STEPS_CONTEXT } from './steps-context.provider';
import { StepsOrientation } from './steps-orientation.type';

// the marker and the line to the next step in a column at the start, beside the rows of the heading, the media and the
// text. Horizontal, once the list is wide enough, one column: the media, the marker and the line as a row, the heading
// and the text, see ORIENTATION_CLASSES of the list. Each part has its own cell, so the media can be above the marker
// there and below the heading in the column, where it would interrupt the line across the step. A row without media is
// empty and takes no room. Next to each other, every step is as high as the highest one; content-start keeps its rows
// at the top instead of stretching them, which would move the marker of a shorter step down, so the markers and the
// lines between them stay level.
const STEP_CLASSES: Record<StepsOrientation, string> = {
    vertical: 'group grid grid-cols-[auto_1fr] content-start gap-x-4',
    horizontal: 'group grid grid-cols-[auto_1fr] content-start gap-x-4 @3xl:grid-cols-1'
};

const MARKER_CLASSES: Record<StepsOrientation, string> = {
    vertical: 'col-1 row-span-3 flex flex-col items-center gap-2',
    horizontal: 'col-1 row-span-3 flex flex-col items-center gap-2 @3xl:row-2 @3xl:mb-4 @3xl:flex-row'
};

// a border rather than a background, which forced colors mode would remove. The last step has no next one to join.
const LINE_CLASSES: Record<StepsOrientation, string> = {
    vertical: 'min-h-4 grow border-s-2 border-outline-variant group-last:hidden',
    horizontal: 'min-h-4 grow border-s-2 border-outline-variant group-last:hidden @3xl:min-h-0 @3xl:border-s-0 @3xl:border-t-2'
};

// the heading starts at the height of the middle of the number, next to it; below it, horizontal, it needs no offset.
const HEADING_CLASSES: Record<StepsOrientation, string> = {
    vertical: 'col-2 row-1 min-w-0 pt-1.5 font-heading text-title',
    horizontal: 'col-2 row-1 min-w-0 pt-1.5 font-heading text-title @3xl:col-1 @3xl:row-3 @3xl:pt-0 @3xl:pe-4'
};

// the space to the next step, which the line beside it spans.
const CONTENT_CLASSES: Record<StepsOrientation, string> = {
    vertical: 'col-2 row-3 mt-1 flex min-w-0 flex-col gap-2 pb-8 text-body group-last:pb-0',
    horizontal: 'col-2 row-3 mt-1 flex min-w-0 flex-col gap-2 pb-8 text-body group-last:pb-0 @3xl:col-1 @3xl:row-4 @3xl:pe-4 @3xl:pb-0'
};

/**
 * A step of `<ui-steps>`, with its heading and your own text: `<ui-step heading="Sign up"><p>…</p></ui-step>`. Its
 * number comes from its place in the list.
 */
@Component({
    selector: 'ui-step',
    templateUrl: './step.component.html',
    host: {
        // a list item of the ordered list of ui-steps, without being an li, which only the consumer could write.
        role: 'listitem',
        '[class]': 'classes()'
    }
})
export class StepComponent {
    private readonly steps: StepsContext = inject(STEPS_CONTEXT);

    /**
     * The heading of the step, like 'Sign up'.
     */
    readonly heading: InputSignal<string> = input.required<string>();

    /**
     * The number of the step, from 1.
     */
    protected readonly number: Signal<number> = computed(() => this.steps.steps().indexOf(this) + 1);

    /**
     * The tailwind classes of the step.
     */
    protected readonly classes: Signal<string> = computed(() => STEP_CLASSES[this.steps.orientation()]);

    /**
     * The tailwind classes of the number and the line to the next step.
     */
    protected readonly markerClasses: Signal<string> = computed(() => MARKER_CLASSES[this.steps.orientation()]);

    /**
     * The tailwind classes of the line to the next step.
     */
    protected readonly lineClasses: Signal<string> = computed(() => LINE_CLASSES[this.steps.orientation()]);

    /**
     * The tailwind classes of the heading.
     */
    protected readonly headingClasses: Signal<string> = computed(() => HEADING_CLASSES[this.steps.orientation()]);

    /**
     * The tailwind classes of the text.
     */
    protected readonly contentClasses: Signal<string> = computed(() => CONTENT_CLASSES[this.steps.orientation()]);
}