import { Component } from '@angular/core';

/**
 * The media at the top of a card that isn't flush, like an image or a drawing, up to its edges, with the padding of the
 * card below it: `<ui-card><ui-card-media><img …></ui-card-media><h2>…</h2></ui-card>`. It centers what it holds; its
 * height and background, like a tint behind a drawing, are yours.
 */
@Component({
    selector: 'ui-card-media',
    templateUrl: './card-media.component.html',
    host: {
        // past the padding of the card, the values of its own, to its edges, and in its corners there, which it clips
        // what it holds to. Relative, for an image that fills it
        class: `
            relative -mx-4 -mt-4 mb-4 flex items-center justify-center overflow-hidden rounded-ss-card rounded-se-card
            sm:-mx-6 sm:-mt-6 sm:mb-6
        `
    }
})
export class CardMediaComponent {}