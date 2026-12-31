import { Component, computed, input, InputSignal, Signal } from '@angular/core';

import { CardMediaPlacement } from './card-media-placement.type';

// past the padding of the card, the values of its own, to its edges, and in its corners there, which it clips what it
// holds to. Relative, for an image that fills it. Only the margins of a side, as the order of margin-inline and those
// of one side isn't certain in the styles.
const TOP_CLASSES: string = `
    relative -ms-4 -me-4 -mt-4 mb-4 flex items-center justify-center overflow-hidden rounded-ss-card rounded-se-card
    sm:-ms-6 sm:-me-6 sm:-mt-6 sm:mb-6
`;

const PLACEMENT_CLASSES: Record<CardMediaPlacement, string> = {
    top: TOP_CLASSES,
    // beside the content from the width of the container on: down to the bottom edge, with the padding after it, and in
    // the corners of the start
    start: `
        ${TOP_CLASSES}
        @xl:me-4 @xl:-mb-4 @xl:rounded-se-none @xl:rounded-es-card
        @xl:sm:me-6 @xl:sm:-mb-6
    `
};

/**
 * The media of a card that isn't flush, like an image or a drawing, up to its edges, with the padding of the card
 * between it and the content: `<ui-card><ui-card-media><img …></ui-card-media><h2>…</h2></ui-card>`. It centers what it
 * holds; its size and background, like a tint behind a drawing, are yours.
 */
@Component({
    selector: 'ui-card-media',
    templateUrl: './card-media.component.html',
    host: { '[class]': 'classes()' }
})
export class CardMediaComponent {
    /**
     * Where it goes: at the top, or beside the content from the `@xl` width of the nearest `@container` on, from the
     * top to the bottom edge, for content that is a row there, like `flex flex-col @xl:flex-row`. Its width beside the
     * content is yours, like `@xl:w-2/5`.
     * @default 'top'
     */
    readonly placement: InputSignal<CardMediaPlacement> = input<CardMediaPlacement>('top');

    /**
     * The tailwind classes of its placement.
     */
    protected readonly classes: Signal<string> = computed(() => PLACEMENT_CLASSES[this.placement()]);
}