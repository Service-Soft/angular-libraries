import { Injector } from '@angular/core';

import { DialogSize } from './dialog-size.type';

/**
 * How a dialog that the DialogService opens behaves.
 */
export type DialogOptions = {
    /**
     * Whether escape closes the dialog. Turn it off only for a dialog the user has to answer, whose content then
     * needs a button that closes it.
     * @default closeOnEscape of provideDialogConfig, true
     */
    closeOnEscape?: boolean,
    /**
     * How wide the dialog gets at most: md for a message or a question, lg for a form whose fields sit side by side,
     * fullscreen for content that takes the whole screen, like the pictures of a gallery.
     * @default size of provideDialogConfig, 'md'
     */
    size?: DialogSize,
    /**
     * Whether the dialog takes the full height a modal dialog gets, whatever its content, so it keeps its size while
     * the content loads or changes. Content that is longer scrolls.
     * @default fullHeight of provideDialogConfig, false
     */
    fullHeight?: boolean,
    /**
     * The heading the dialog shows above the component, which also names the dialog. Without one, the component
     * brings its own heading, if any.
     */
    heading?: string,
    /**
     * Whether the dialog shows a button that closes it, next to its heading.
     * @default closeButton of provideDialogConfig, false
     */
    closeButton?: boolean,
    /**
     * What the component injects from, like the injector of the component that opens it, so it gets the services and
     * configs provided there, on its route included.
     * @default the injector the DialogService is provided in
     */
    injector?: Injector
};