import { InputValidation } from '@service-soft/ui/input';

import { JournalEntryFormLine } from './journal-entry-form-line.model';

/**
 * A line of the entry being typed, as the form shows it.
 */
export type JournalEntryFormLineView = {
    /**
     * The line.
     */
    line: JournalEntryFormLine,
    /**
     * What screen readers call the group of its inputs, like 'Line 1'.
     */
    label: string,
    /**
     * What screen readers call the button that removes it.
     */
    removeLabel: string,
    /**
     * Checks that the line has an amount on exactly one side, as the rule of its debit input.
     */
    validateAmount: InputValidation<number | undefined>
};
