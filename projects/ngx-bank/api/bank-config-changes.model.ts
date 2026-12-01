import { ConfirmDialogData } from '@service-soft/ui/dialog';

import { BankConfig } from './bank-config.model';
import { BankLabelsChanges } from './bank-labels-changes.model';

/**
 * The values to change in the config of the bank. Everything is optional, including every single path, label and text
 * of the confirm dialog, but the requests need the baseUrl once.
 */
export type BankConfigChanges = Partial<Omit<
    BankConfig,
    'baseUrl' | 'invoicingUrl' | 'bookkeepingUrl' | 'paths' | 'labels' | 'reverseMatchConfirmDialogData'
>> & {
    /**
     * The url of the bank routes of your api, like 'https://api.example.com/bank'.
     */
    baseUrl?: string,
    /**
     * The url of the invoicing routes of your api, like 'https://api.example.com/invoicing', for matching with invoices.
     */
    invoicingUrl?: string,
    /**
     * The url of the bookkeeping routes of your api, like 'https://api.example.com/bookkeeping', for matching with
     * expenses and accounts of the books.
     */
    bookkeepingUrl?: string,
    /**
     * The paths to change.
     */
    paths?: Partial<BankConfig['paths']>,
    /**
     * The labels to change, by the view that shows them.
     */
    labels?: BankLabelsChanges,
    /**
     * The texts of the question before reversing a match to change.
     */
    reverseMatchConfirmDialogData?: Partial<ConfirmDialogData>
};
