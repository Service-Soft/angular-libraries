import { booleanAttribute, Component, computed, ElementRef, inject, input, InputSignal, InputSignalWithTransform, output, OutputEmitterRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';

import { DialogConfig } from './dialog-config.model';
import { DIALOG_CONFIG } from './dialog-config.provider';
import { DialogSize } from './dialog-size.type';

let nextHeadingId: number = 0;

// the browser centers a modal dialog with margin auto, which tailwind's preflight sets to 0, so m-auto brings it back. It
// keeps the dialog smaller than the viewport, overflow-auto scrolls content that doesn't fit instead of cutting it off.
// A dialog sits on elevation 3. Its padding is dialog-padding-*, which what sticks to its bottom with sticky-bottom,
// like the buttons of an editor of ngx-entity, reaches into, so nothing scrolls by below them.
const DIALOG_SIZE_CLASSES: Record<DialogSize, string> = {
    md: 'm-auto w-full max-w-lg overflow-auto rounded-dialog bg-surface dialog-padding-6 text-on-surface shadow-3 backdrop:bg-scrim',
    lg: 'm-auto w-full max-w-4xl overflow-auto rounded-dialog bg-surface dialog-padding-6 text-on-surface shadow-3 backdrop:bg-scrim',
    // the browser keeps a modal dialog a little smaller than the viewport, which max-h-none and max-w-none undo. Nothing
    // is around it, so it has no corners and no shadow.
    fullscreen: 'm-0 size-full max-h-none max-w-none overflow-auto bg-surface dialog-padding-4 text-on-surface backdrop:bg-scrim'
};

// the close button sits in the corner of the dialog, at its padding, which the header keeps free. A modal dialog is
// fixed, so it is what the button is positioned in.
const CLOSE_BUTTON_CLASSES: Record<DialogSize, string> = {
    md: 'absolute end-6 top-6',
    lg: 'absolute end-6 top-6',
    fullscreen: 'absolute end-4 top-4'
};

// as high as the close button, 2.5rem, with its width and a gap free at the end.
const HEADER_CLASSES: Record<'withCloseButton' | 'withoutCloseButton', string> = {
    withCloseButton: 'mb-4 flex min-h-10 items-center pe-12',
    withoutCloseButton: 'mb-4'
};

// as high as the viewport, which the browser keeps a modal dialog a little smaller than, the same in every browser, so
// no size has to know that margin. A fullscreen dialog is as high already.
const FULL_HEIGHT_CLASSES: string = 'h-full';

/**
 * A modal dialog on the native dialog element: `<ui-dialog #dialog>`, opened with dialog.open(). The browser
 * moves focus into it, keeps it there, closes it on escape and returns focus to where it was. A button in a
 * `<form method="dialog">` inside it closes it as well.
 * To open a component as a dialog from code, use the DialogService instead.
 * It is labelled by its first heading, unless it has a label. With a heading as input, the dialog shows it above its
 * content, and with closeButton a button next to it that closes the dialog. Without either, the content is all it shows.
 */
@Component({
    selector: 'ui-dialog',
    templateUrl: './dialog.component.html',
    imports: [ButtonComponent, IconComponent],
    host: {
        // the dialog is in the top layer while it is open and hidden otherwise, so the wrapper needs no box.
        class: 'contents'
    }
})
export class DialogComponent {
    private readonly dialog: Signal<ElementRef<HTMLDialogElement>> = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

    private readonly config: DialogConfig = inject(DIALOG_CONFIG);

    /**
     * The name screen readers announce, for a dialog without a heading. Not aria-label, which would stay on the
     * component's own element instead of the dialog.
     */
    readonly label: InputSignal<string | undefined> = input<string>();

    /**
     * Whether escape closes the dialog. Turn it off only for a dialog the user has to answer, like a question that
     * has no default. The dialog then needs a button that closes it.
     */
    readonly closeOnEscape: InputSignalWithTransform<boolean, unknown> = input(this.config.closeOnEscape, { transform: booleanAttribute });

    /**
     * How wide the dialog gets at most: md for a message or a question, lg for a form whose fields sit side by side,
     * fullscreen for content that takes the whole screen, like the pictures of a gallery.
     */
    readonly size: InputSignal<DialogSize> = input<DialogSize>(this.config.size);

    /**
     * Whether the dialog takes the full height a modal dialog gets, whatever its content, so it keeps its size while
     * the content loads or changes, like a record that opens over a list. Content that is longer scrolls.
     */
    readonly fullHeight: InputSignalWithTransform<boolean, unknown> = input(this.config.fullHeight, { transform: booleanAttribute });

    /**
     * The heading the dialog shows above its content, which also names it. None by default, for content that brings
     * its own heading.
     */
    readonly heading: InputSignal<string | undefined> = input<string>();

    /**
     * Whether the dialog shows a button that closes it, next to its heading. Like escape, it doesn't close the dialog
     * while something it started runs.
     */
    readonly closeButton: InputSignalWithTransform<boolean, unknown> = input(this.config.closeButton, { transform: booleanAttribute });

    /**
     * Emits when the dialog closed, also when the browser closed it, like on escape.
     */
    readonly closed: OutputEmitterRef<void> = output();

    /**
     * The tailwind classes of the dialog.
     */
    protected readonly classes: Signal<string> = computed(() => {
        const size: DialogSize = this.size();
        const fullHeight: boolean = this.fullHeight() && size !== 'fullscreen';
        return fullHeight ? `${DIALOG_SIZE_CLASSES[size]} ${FULL_HEIGHT_CLASSES}` : DIALOG_SIZE_CLASSES[size];
    });

    // how many works keepOpen waits for, which escape doesn't close the dialog during. A count, as they may overlap.
    private readonly keptOpen: WritableSignal<number> = signal(0);

    /**
     * The tailwind classes of the close button.
     */
    protected readonly closeButtonClasses: Signal<string> = computed(() => CLOSE_BUTTON_CLASSES[this.size()]);

    /**
     * The tailwind classes of the header, which holds the heading.
     */
    protected readonly headerClasses: Signal<string> = computed(() => {
        return HEADER_CLASSES[this.closeButton() ? 'withCloseButton' : 'withoutCloseButton'];
    });

    /**
     * Whether something the dialog started runs, which the close button waits for.
     */
    protected readonly working: Signal<boolean> = computed(() => this.keptOpen() > 0);

    /**
     * The name of the close button.
     */
    protected readonly closeLabel: string = this.config.closeLabel;

    /**
     * The icon of the close button.
     */
    protected readonly closeIcon: IconDefinition = faXmark;

    // whether escape closes the dialog now
    private readonly closesOnEscape: Signal<boolean> = computed(() => this.closeOnEscape() && !this.working());

    /**
     * The closedby attribute of the dialog: none while escape doesn't close it.
     */
    // closedby="none" keeps the browser from closing the dialog on escape, without the cancel event.
    protected readonly closedBy: Signal<'none' | undefined> = computed(() => this.closesOnEscape() ? undefined : 'none');

    /**
     * Keeps the dialog open on escape in browsers without closedby, while closeOnEscape is false or something runs.
     * @param event - The cancel event the browser fires before it closes the dialog on escape.
     */
    // browsers only let a page cancel this once per user interaction, so pressing escape twice in a row still closes
    // the dialog there. closed then emits like for any other way it closes.
    protected preventEscape(event: Event): void {
        if (!this.closesOnEscape()) {
            event.preventDefault();
        }
    }

    /**
     * Keeps escape from closing the dialog until a work it started is done, like what a button of it sends, whose end
     * would else find the dialog closed. Closing it from code still works.
     * @param work - The work.
     * @returns What the work resolves with.
     */
    async keepOpenWhile<T>(work: Promise<T>): Promise<T> {
        this.keptOpen.update(count => count + 1);
        try {
            return await work;
        }
        finally {
            this.keptOpen.update(count => count - 1);
        }
    }

    /**
     * Opens the dialog as a modal, above everything else, and makes the rest of the page inert.
     */
    // the native dialog also opens without being a modal with show(), which leaves the page usable and the focus where
    // it is. A dialog of this library is always a modal, so open() is enough of a name.
    open(): void {
        this.labelByFirstHeading();
        this.dialog().nativeElement.showModal();
    }

    /**
     * Closes the dialog.
     */
    close(): void {
        this.dialog().nativeElement.close();
    }

    // a dialog needs an accessible name, and its heading is what everyone sees as its name anyway.
    private labelByFirstHeading(): void {
        const element: HTMLDialogElement = this.dialog().nativeElement;
        if (this.label() != undefined || element.hasAttribute('aria-labelledby')) {
            return;
        }
        const heading: HTMLElement | null = element.querySelector('h1, h2, h3, h4, h5, h6');
        if (heading == undefined) {
            return;
        }
        heading.id ||= `ui-dialog-heading-${nextHeadingId++}`;
        element.setAttribute('aria-labelledby', heading.id);
    }
}