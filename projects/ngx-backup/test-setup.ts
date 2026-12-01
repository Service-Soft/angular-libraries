import { DialogTestingUtilities } from 'testing/dialog';

// jsdom has no modal dialogs, which ask before a transport is removed.
DialogTestingUtilities.addModalDialogs();
