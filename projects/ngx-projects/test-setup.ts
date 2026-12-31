import { DialogTestingUtilities } from 'testing/dialog';
import { PopoverTestingUtilities } from 'testing/popover';
import { ResizeObserverTestingUtilities } from 'testing/resize-observer';

// jsdom has no popover api, which the menus, the lists of the selects and chips and the calendars of the dates open with.
PopoverTestingUtilities.addPopovers();

// jsdom has no modal dialogs, which ask before something is deleted.
DialogTestingUtilities.addModalDialogs();

// jsdom has no ResizeObserver, which the scroll region of the board watches its width with.
ResizeObserverTestingUtilities.addResizeObservers();