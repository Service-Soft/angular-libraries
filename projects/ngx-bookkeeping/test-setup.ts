import { PopoverTestingUtilities } from 'testing/popover';

// jsdom has no popover api, which the lists of the autocompletes and the calendars of the dates open with.
PopoverTestingUtilities.addPopovers();

// jsdom has no layout and no ResizeObserver, which the scroll regions of the reports watch their widths with. Nothing
// is ever wider than it is there, so an observer that never calls back is what jsdom would answer.
globalThis.ResizeObserver ??= class implements ResizeObserver {
    /**
     * Observes nothing, as jsdom has no sizes.
     */
    observe(): void {
        // jsdom has no sizes to observe
    }

    /**
     * Stops observing nothing.
     */
    unobserve(): void {
        // nothing is observed
    }

    /**
     * Stops observing nothing.
     */
    disconnect(): void {
        // nothing is observed
    }
};
