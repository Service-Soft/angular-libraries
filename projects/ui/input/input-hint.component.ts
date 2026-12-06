import { Component, computed, ElementRef, inject, input, InputSignal, OnDestroy, Signal, viewChild } from '@angular/core';
import { faCircleInfo } from '@fortawesome/free-solid-svg-icons/faCircleInfo';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';

import { InputConfig } from './input-config.model';
import { INPUT_CONFIG } from './input-config.provider';

// a target of 24px, which its negative margins keep from making the line of the label higher than the label alone. The
// focus ring is offset, so it never depends on the color of the icon.
const BUTTON_CLASSES: string = `
    -my-0.5 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-colors
    hover:text-on-surface
    focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary
    [&_svg]:size-[1em]
`;

// placed like ui-popover, below the button, flipped where it doesn't fit, as wide as a short text at most, so a hint
// reads like a note rather than a line across the page. Popovers sit on elevation 2.
const TIP_CLASSES: string = `
    inset-auto mx-0 my-1 max-w-xs rounded-popover border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface shadow-2
    [position-area:block-end_span-inline-end] [position-try-fallbacks:flip-block,flip-inline]
`;

// long enough that a pointer passing over the button on its way doesn't open the tip, short enough that one resting on
// it does without waiting; a pointer moving from the button to the tip gets there before it closes.
const OPEN_DELAY_MS: number = 300;
const CLOSE_DELAY_MS: number = 200;

/**
 * The hint of an input as an info button beside its label, whose tip shows the hint. A click, a tap, Enter or Space
 * opens and closes it, like any button with a popover, escape or a click outside closes it, and resting the mouse on
 * the button opens it until the mouse leaves. The tip is in the page while closed, so screen readers read the hint as
 * the description of the input and of the button, and search engines find it. The field of every control of ui renders
 * it, see hintDisplay.
 */
@Component({
    selector: 'ui-input-hint',
    templateUrl: './input-hint.component.html',
    imports: [IconComponent],
    host: {
        class: 'contents'
    }
})
export class InputHintComponent implements OnDestroy {
    /**
     * The hint.
     */
    readonly hint: InputSignal<string> = input.required<string>();

    /**
     * The id of the text of the hint, which the input and the button are described by.
     */
    readonly hintId: InputSignal<string> = input.required<string>();

    /**
     * The label of the input, which names the button with the label of the button, like 'More information, Due date'.
     */
    readonly label: InputSignal<string> = input.required<string>();

    private readonly config: InputConfig = inject(INPUT_CONFIG);

    /**
     * The name of the button.
     */
    protected readonly buttonLabel: Signal<string> = computed(() => `${this.config.hintButtonLabel}, ${this.label()}`);

    /**
     * The id of the tip, which the button opens.
     */
    protected readonly tipId: Signal<string> = computed(() => `${this.hintId()}-tip`);

    /**
     * The anchor the tip is placed at, the button.
     */
    protected readonly anchorName: Signal<string> = computed(() => `--${this.tipId()}`);

    /**
     * The icon of the button.
     */
    protected readonly icon: IconDefinition = faCircleInfo;

    /**
     * The tailwind classes of the button.
     */
    protected readonly buttonClasses: string = BUTTON_CLASSES;

    /**
     * The tailwind classes of the tip.
     */
    protected readonly tipClasses: string = TIP_CLASSES;

    private readonly tip: Signal<ElementRef<HTMLElement>> = viewChild.required<ElementRef<HTMLElement>>('tip');

    // how the open tip was opened: by resting the mouse on the button, which closes it when the mouse leaves, or by the
    // button itself, which keeps it open until the user closes it.
    private openedBy: 'hover' | 'button' | undefined;

    private timer: ReturnType<typeof setTimeout> | undefined;

    ngOnDestroy(): void {
        clearTimeout(this.timer);
    }

    /**
     * Opens the tip a moment after the mouse came to rest on the button or the tip, or keeps it open.
     * @param event - The pointerenter event.
     */
    // only for a mouse: a touch or a pen sends pointerenter right before the click of a tap, which opens it anyway.
    protected enter(event: PointerEvent): void {
        if (event.pointerType !== 'mouse') {
            return;
        }
        clearTimeout(this.timer);
        if (this.openedBy != undefined) {
            return;
        }
        this.timer = setTimeout(() => this.openOnHover(), OPEN_DELAY_MS);
    }

    /**
     * Closes a tip the mouse opened a moment after it left the button and the tip.
     * @param event - The pointerleave event.
     */
    protected leave(event: PointerEvent): void {
        if (event.pointerType !== 'mouse') {
            return;
        }
        clearTimeout(this.timer);
        if (this.openedBy === 'hover') {
            this.timer = setTimeout(() => this.tip().nativeElement.hidePopover(), CLOSE_DELAY_MS);
        }
    }

    /**
     * Keeps a tip the mouse opened open once the button is clicked, rather than letting the click close it again.
     * @param event - The click event, before the browser toggles the tip.
     */
    // the browser toggles the popover after the click event, unless it is cancelled.
    protected click(event: MouseEvent): void {
        clearTimeout(this.timer);
        if (this.openedBy === 'hover') {
            event.preventDefault();
        }
        this.openedBy = 'button';
    }

    /**
     * Forgets how the tip was opened once the browser closed it, like on escape or a click outside.
     * @param open - Whether the tip is open now.
     */
    protected toggle(open: boolean): void {
        if (!open) {
            this.openedBy = undefined;
        }
    }

    // resting on the button doesn't close another popover that is open, like the list of a select: opening this one, which
    // isn't inside of it, would. A popover the hint is inside of, like a filter, stays open anyway.
    private openOnHover(): void {
        const tip: HTMLElement = this.tip().nativeElement;
        const othersOpen: boolean = Array.from(document.querySelectorAll(':popover-open')).some(popover => !popover.contains(tip));
        if (othersOpen) {
            return;
        }
        this.openedBy = 'hover';
        tip.showPopover();
    }
}