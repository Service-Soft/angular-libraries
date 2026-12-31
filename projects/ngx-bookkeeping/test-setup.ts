import { PopoverTestingUtilities } from 'testing/popover';
import { ResizeObserverTestingUtilities } from 'testing/resize-observer';

// jsdom has no popover api, which the lists of the selects and the calendars of the dates open with.
PopoverTestingUtilities.addPopovers();

// jsdom has no ResizeObserver, which the scroll regions of the reports watch their widths with.
ResizeObserverTestingUtilities.addResizeObservers();