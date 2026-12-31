import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, InputSignal, Signal } from '@angular/core';

import { HeadingLevel } from './heading-level.type';
import { HeadingSize } from './heading-size.type';

// the label sizes are lighter than the others, which headings are not: every heading has the weight of a title.
const SIZE_CLASSES: Record<HeadingSize, string> = {
    display: 'font-heading text-display',
    headline: 'font-heading text-headline',
    title: 'font-heading text-title',
    'label-lg': 'font-heading text-label-lg font-semibold',
    label: 'font-heading text-label font-semibold'
};

// the size of a heading of each level, as the pages and sections of the libraries use them.
const LEVEL_SIZES: Record<HeadingLevel, HeadingSize> = {
    1: 'headline',
    2: 'title',
    3: 'label-lg',
    4: 'label-lg',
    5: 'label-lg',
    6: 'label-lg'
};

/**
 * A native heading whose level is a value, for a component whose heading has to fit the page it is used on:
 * `<ui-heading [level]="level()">Prices</ui-heading>` renders an `<h1>` to `<h6>`, which search engines and screen
 * readers read as the heading it is. Its content is your own, like a text or a link. It looks like a heading of its
 * level, unless `size` says otherwise, like the title of a card that is a title wherever the page puts it.
 */
@Component({
    selector: 'ui-heading',
    templateUrl: './heading.component.html',
    imports: [NgTemplateOutlet],
    host: {
        '[class]': 'classes()'
    }
})
export class HeadingComponent {
    /**
     * The level of the heading, 1 for the title of a page.
     */
    readonly level: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * How large it looks, whatever its level: 'headline' for level 1, 'title' for 2 and 'label-lg' below by default.
     */
    readonly size: InputSignal<HeadingSize | undefined> = input<HeadingSize>();

    /**
     * The font and the size of the heading.
     */
    protected readonly classes: Signal<string> = computed(() => `block ${SIZE_CLASSES[this.size() ?? LEVEL_SIZES[this.level()]]}`);
}