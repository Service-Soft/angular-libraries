import { Component, computed, inject, Signal } from '@angular/core';

import { StepLayout } from './step-layout.type';
import { StepsContext } from './steps-context.model';
import { STEPS_CONTEXT } from './steps-context.provider';

// a cell of the grid of the step, see STEP_CLASSES of the step: below the heading, next to the line that joins the
// numbers, which it would interrupt across the step. Horizontal, once the steps stand next to each other, at the top,
// above the number, so equally high media keep the numbers level. On a card always at the top, like there.
const MEDIA_CLASSES: Record<StepLayout, string> = {
    vertical: 'col-2 row-2 mt-3 mb-2 flex min-w-0 items-center justify-center overflow-hidden',
    horizontal: 'col-2 row-2 mt-3 mb-2 flex min-w-0 items-center justify-center overflow-hidden @3xl:col-1 @3xl:row-1 @3xl:mt-0 @3xl:mb-4',
    cards: 'col-1 row-1 mb-4 flex min-w-0 items-center justify-center overflow-hidden'
};

/**
 * The media of a step, like an image or a drawing: `<ui-step heading="…"><ui-step-media>…</ui-step-media><p>…</p>
 * </ui-step>`. Below the heading, beside the line that joins the numbers, and above the number once the steps stand next
 * to each other. It centers what it holds; its height and background are yours.
 */
@Component({
    selector: 'ui-step-media',
    templateUrl: './step-media.component.html',
    host: {
        '[class]': 'classes()'
    }
})
export class StepMediaComponent {
    private readonly steps: StepsContext = inject(STEPS_CONTEXT);

    /**
     * The tailwind classes of the media in the orientation of the steps.
     */
    protected readonly classes: Signal<string> = computed(() => {
        return MEDIA_CLASSES[this.steps.variant() === 'cards' ? 'cards' : this.steps.orientation()];
    });
}