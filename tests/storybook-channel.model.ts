/**
 * The channel through which the preview of storybook and its manager talk, which tells the preview what story to show.
 */
export type StorybookChannel = {
    /**
     * Listens to an event.
     */
    on: (event: string, listener: (payload: unknown) => void) => void,
    /**
     * Stops listening to an event.
     */
    off: (event: string, listener: (payload: unknown) => void) => void,
    /**
     * Sends an event.
     */
    emit: (event: string, payload: unknown) => void
};

declare global {
    /**
     * The window of the page of a story, which has the channel of the preview of storybook.
     */
    interface Window {
        /**
         * The channel of the preview, which a test sends what story to show.
         */
        __STORYBOOK_ADDONS_CHANNEL__: StorybookChannel
    }
}