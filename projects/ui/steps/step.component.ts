import { Component, computed, inject, input, InputSignal, Signal } from '@angular/core';

import { StepLayout } from './step-layout.type';
import { StepsContext } from './steps-context.model';
import { STEPS_CONTEXT } from './steps-context.provider';

// the marker and the line to the next step in a column at the start, beside the rows of the heading, the media and the
// text. Horizontal, once the list is wide enough, one column: the media, the marker and the line as a row, the heading
// and the text, see LIST_CLASSES of the list. Each part has its own cell, so the media can be above the marker
// there and below the heading in the column, where it would interrupt the line across the step. A row without media is
// empty and takes no room. Next to each other, every step is as high as the highest one; content-start keeps its rows
// at the top instead of stretching them, which would move the marker of a shorter step down, so the markers and the
// lines between them stay level.
// A card is the one column of wide horizontal steps at every width, without the line, which it has no room beside: the
// media, the number, the heading and the text. Outlined like an outlined ui-card: on a filled one, the tint behind the
// number would hardly differ from the card, whose surface-container is about as light.
const STEP_CLASSES: Record<StepLayout, string> = {
    vertical: 'group grid grid-cols-[auto_1fr] content-start gap-x-4',
    horizontal: 'group grid grid-cols-[auto_1fr] content-start gap-x-4 @3xl:grid-cols-1',
    cards: 'group grid grid-cols-1 content-start rounded-card border border-outline-variant bg-surface p-6 text-on-surface'
};

const MARKER_CLASSES: Record<StepLayout, string> = {
    vertical: 'col-1 row-span-3 flex flex-col items-center gap-2',
    horizontal: 'col-1 row-span-3 flex flex-col items-center gap-2 @3xl:row-2 @3xl:mb-4 @3xl:flex-row',
    cards: 'col-1 row-2 mb-4 flex'
};

// filled, with a transparent border that keeps the circle in forced colors mode; at least as large as the number, which
// can grow with larger text. On a card, the tint of primary with the number in primary, a pair whose contrast the
// theme checks, so it doesn't compete with the heading.
const NUMBER_CLASSES: Record<StepLayout, string> = {
    vertical: `
        flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full border-2 border-transparent bg-primary px-2 text-label-lg
        text-on-primary
    `,
    horizontal: `
        flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full border-2 border-transparent bg-primary px-2 text-label-lg
        text-on-primary
    `,
    cards: `
        flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full border-2 border-transparent bg-primary-tint px-2
        text-label-lg text-primary
    `
};

// a border rather than a background, which forced colors mode would remove. The last step has no next one to join.
const LINE_CLASSES: Record<StepLayout, string> = {
    vertical: 'min-h-4 grow border-s-2 border-outline-variant group-last:hidden',
    horizontal: 'min-h-4 grow border-s-2 border-outline-variant group-last:hidden @3xl:min-h-0 @3xl:border-s-0 @3xl:border-t-2',
    cards: 'hidden'
};

// the heading starts at the height of the middle of the number, next to it; below it, horizontal, it needs no offset.
const HEADING_CLASSES: Record<StepLayout, string> = {
    vertical: 'col-2 row-1 min-w-0 pt-1.5 font-heading text-title',
    horizontal: 'col-2 row-1 min-w-0 pt-1.5 font-heading text-title @3xl:col-1 @3xl:row-3 @3xl:pt-0 @3xl:pe-4',
    cards: 'col-1 row-3 min-w-0 font-heading text-title'
};

// the space to the next step, which the line beside it spans. A card has the gap of the list instead.
const CONTENT_CLASSES: Record<StepLayout, string> = {
    vertical: 'col-2 row-3 mt-1 flex min-w-0 flex-col gap-2 pb-8 text-body group-last:pb-0',
    horizontal: 'col-2 row-3 mt-1 flex min-w-0 flex-col gap-2 pb-8 text-body group-last:pb-0 @3xl:col-1 @3xl:row-4 @3xl:pe-4 @3xl:pb-0',
    cards: 'col-1 row-4 mt-1 flex min-w-0 flex-col gap-2 text-body'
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

    private readonly layout: Signal<StepLayout> = computed(() => this.steps.variant() === 'cards' ? 'cards' : this.steps.orientation());

    /**
     * The tailwind classes of the step.
     */
    protected readonly classes: Signal<string> = computed(() => STEP_CLASSES[this.layout()]);

    /**
     * The tailwind classes of the number and the line to the next step.
     */
    protected readonly markerClasses: Signal<string> = computed(() => MARKER_CLASSES[this.layout()]);

    /**
     * The tailwind classes of the number.
     */
    protected readonly numberClasses: Signal<string> = computed(() => NUMBER_CLASSES[this.layout()]);

    /**
     * The tailwind classes of the line to the next step.
     */
    protected readonly lineClasses: Signal<string> = computed(() => LINE_CLASSES[this.layout()]);

    /**
     * The tailwind classes of the heading.
     */
    protected readonly headingClasses: Signal<string> = computed(() => HEADING_CLASSES[this.layout()]);

    /**
     * The tailwind classes of the text.
     */
    protected readonly contentClasses: Signal<string> = computed(() => CONTENT_CLASSES[this.layout()]);
}