import { DialogTestingUtilities } from 'testing/dialog';

// jsdom has no modal dialogs, which ask before a connection is deleted.
DialogTestingUtilities.addModalDialogs();
