import { PopoverTestingUtilities } from 'testing/popover';
import { ResizeObserverTestingUtilities } from 'testing/resize-observer';

// jsdom has no popover api, which the lists of the selects and autocompletes and the calendars of the dates open with.
PopoverTestingUtilities.addPopovers();

// jsdom has no ResizeObserver, which the tables watch their widths with.
ResizeObserverTestingUtilities.addResizeObservers();