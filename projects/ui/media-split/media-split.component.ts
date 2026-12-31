import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, inject, input, InputSignal, InputSignalWithTransform, Signal } from '@angular/core';

import { MediaSplitAlign } from './media-split-align.type';
import { MediaSplitConfig } from './media-split-config.model';
import { MEDIA_SPLIT_CONFIG } from './media-split-config.provider';
import { MediaSplitPosition } from './media-split-position.type';
import { MediaSplitWidth } from './media-split-width.type';

const BASE_CLASSES: string = 'grid gap-8';

// the columns in the order they show, from the width of the split itself rather than the screen, so it also stacks in a
// narrow column of a wide page. The columns have min-w-0, which lets them shrink below their longest word or widest
// image, which then wrap or scale instead of overflowing.
const COLUMN_CLASSES: Record<MediaSplitPosition, Record<MediaSplitWidth, string>> = {
    start: {
        narrow: '@3xl:grid-cols-[1fr_2fr]',
        half: '@3xl:grid-cols-2',
        wide: '@3xl:grid-cols-[3fr_2fr]'
    },
    end: {
        narrow: '@3xl:grid-cols-[2fr_1fr]',
        half: '@3xl:grid-cols-2',
        wide: '@3xl:grid-cols-[2fr_3fr]'
    }
};

const ALIGN_CLASSES: Record<MediaSplitAlign, string> = {
    start: '@3xl:items-start',
    center: '@3xl:items-center'
};

// the media keeps its place in the html, first or after the text, so screen readers and the stacked layout on narrow
// screens have the same order whichever side it is on; next to the text it only moves to its side visually.
const MEDIA_POSITION_CLASSES: Record<MediaSplitPosition, Record<'mediaFirst' | 'textFirst', string>> = {
    start: { mediaFirst: 'min-w-0', textFirst: 'min-w-0 @3xl:order-first' },
    end: { mediaFirst: 'min-w-0 @3xl:order-last', textFirst: 'min-w-0' }
};

/**
 * Media next to text, like an image beside a paragraph about it: `<ui-media-split><ui-media-split-media><img …/>
 * </ui-media-split-media><h2>…</h2><p>…</p></ui-media-split>`. Where the split is narrower than 48rem, the media
 * stands above the text. Splits below each other with the position switching between start and end zig-zag down a
 * page.
 * Unset inputs fall back to the values provided with provideMediaSplitConfig.
 */
@Component({
    selector: 'ui-media-split',
    templateUrl: './media-split.component.html',
    imports: [NgTemplateOutlet],
    host: {
        // a container, so the split decides by its own width whether the media fits next to the text.
        class: 'block @container'
    }
})
export class MediaSplitComponent {
    private readonly config: MediaSplitConfig = inject(MEDIA_SPLIT_CONFIG);

    /**
     * On which side of the text the media stands while they are next to each other. The default comes from
     * provideMediaSplitConfig.
     */
    readonly position: InputSignal<MediaSplitPosition> = input<MediaSplitPosition>(this.config.position);

    /**
     * How much of the width the media takes while it is next to the text: a third, half, or three fifths. The default
     * comes from provideMediaSplitConfig.
     */
    readonly mediaWidth: InputSignal<MediaSplitWidth> = input<MediaSplitWidth>(this.config.mediaWidth);

    /**
     * How the media and the text line up while they are next to each other: at their tops, or centered on each other.
     * The default comes from provideMediaSplitConfig.
     */
    readonly align: InputSignal<MediaSplitAlign> = input<MediaSplitAlign>(this.config.align);

    /**
     * Whether the text comes before the media while they are below each other, and for screen readers, like the name of
     * a business above its photo in a hero. Next to each other, the media stays on the side of its position. The
     * default comes from provideMediaSplitConfig.
     */
    readonly textFirst: InputSignalWithTransform<boolean, unknown> = input(this.config.textFirst, { transform: booleanAttribute });

    /**
     * The tailwind classes of the grid.
     */
    protected readonly classes: Signal<string> = computed(() => {
        return `${BASE_CLASSES} ${COLUMN_CLASSES[this.position()][this.mediaWidth()]} ${ALIGN_CLASSES[this.align()]}`;
    });

    /**
     * The tailwind classes of the column of the media.
     */
    protected readonly mediaClasses: Signal<string> = computed(
        () => MEDIA_POSITION_CLASSES[this.position()][this.textFirst() ? 'textFirst' : 'mediaFirst']
    );
}