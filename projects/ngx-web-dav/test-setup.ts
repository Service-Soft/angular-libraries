import { DialogTestingUtilities } from 'testing/dialog';
import { PopoverTestingUtilities } from 'testing/popover';
import { ResizeObserverTestingUtilities } from 'testing/resize-observer';

// jsdom has no modal dialogs, which add, change and delete the connections.
DialogTestingUtilities.addModalDialogs();

// jsdom has no popover api, which the filters of the table open with.
PopoverTestingUtilities.addPopovers();

// jsdom has no ResizeObserver, which the tables watch their widths with.
ResizeObserverTestingUtilities.addResizeObservers();