import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, input, InputSignal, InputSignalWithTransform, Signal } from '@angular/core';

import { InputTextBadge } from './input-text-badge.model';
import { InputTextBadgeUtilities } from './input-text-badge.utilities';
import { InputTextSegment } from './input-text-segment.model';

// behind the text, which the native input draws above it in on-surface, a checked pair with the tint, along with its
// cursor and its selection. The ring reaches past the text without moving it, as padding would. Forced colors drop the
// background and the ring and keep the outline, so the badge keeps its shape there. A badge that wraps onto the next
// line of a textarea is drawn whole on each.
const BADGE_CLASSES: string = 'rounded-sm bg-secondary-tint outline outline-transparent ring-2 ring-secondary-tint box-decoration-clone';

// the place of the layer, over the native input, and the text of it as the one of the input: a textarea wraps it, an
// input keeps it on one line in the middle, which scrolls instead. It holds no text anyone reads.
const LAYER_CLASSES: Record<'single' | 'multi', string> = {
    single: 'pointer-events-none absolute inset-0 flex items-center overflow-hidden text-transparent',
    multi: 'pointer-events-none absolute inset-0 overflow-hidden text-transparent'
};
const TEXT_CLASSES: Record<'single' | 'multi', string> = {
    single: 'w-max whitespace-pre',
    multi: 'whitespace-pre-wrap wrap-break-word'
};

/**
 * The layer behind the native input of a text input with badges, which draws the badges where the text of the input
 * holds them. Its text is the one of the input, transparent, in the same font, padding and wrapping, and moves as the
 * input scrolls. A control renders it with the classes of its box.
 */
@Component({
    selector: 'ui-input-text-badges',
    templateUrl: './input-text-badges.component.html',
    imports: [NgTemplateOutlet],
    host: {
        'aria-hidden': 'true',
        '[class]': 'hostClasses()'
    }
})
export class InputTextBadgesComponent {
    /**
     * The text of the input.
     */
    readonly text: InputSignal<string> = input.required<string>();

    /**
     * The badges of the text, as InputTextBadgeUtilities.resolveFitting gives them.
     */
    readonly badges: InputSignal<InputTextBadge[]> = input.required<InputTextBadge[]>();

    /**
     * How far the input is scrolled to the right, in pixels.
     */
    readonly scrollLeft: InputSignal<number> = input(0);

    /**
     * How far the input is scrolled down, in pixels.
     */
    readonly scrollTop: InputSignal<number> = input(0);

    /**
     * The tailwind classes of the box of the native input: its background, border, padding and font.
     */
    readonly classes: InputSignal<string> = input.required<string>();

    /**
     * Whether the native input is a textarea, whose text wraps, rather than an input, which keeps it on one line.
     */
    readonly multiline: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The tailwind classes of the layer.
     */
    protected readonly hostClasses: Signal<string> = computed(() => {
        return `${LAYER_CLASSES[this.multiline() ? 'multi' : 'single']} ${this.classes()}`;
    });

    /**
     * The tailwind classes of its text.
     */
    protected readonly textClasses: Signal<string> = computed(() => TEXT_CLASSES[this.multiline() ? 'multi' : 'single']);

    /**
     * The pieces the text is drawn in.
     */
    protected readonly segments: Signal<InputTextSegment[]> = computed(() => {
        return InputTextBadgeUtilities.resolveSegments(this.text(), this.badges());
    });

    /**
     * The tailwind classes of a badge.
     */
    protected readonly badgeClasses: string = BADGE_CLASSES;

    /**
     * How far the text is moved, so it stays under the text of the input as that scrolls.
     */
    protected readonly translate: Signal<string> = computed(() => `${-this.scrollLeft()}px ${-this.scrollTop()}px`);
}