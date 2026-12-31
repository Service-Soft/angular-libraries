import { ConfirmDialogData } from '@service-soft/ui/dialog';

import { BookkeepingConfig } from './bookkeeping-config.model';
import { BookkeepingLabelsChanges } from './bookkeeping-labels-changes.model';

/**
 * The values to change in the config of the books. Everything is optional, including every single path, label and text
 * of the confirm dialogs, but the requests need the baseUrl once.
 */
export type BookkeepingConfigChanges = Partial<Omit<
    BookkeepingConfig,
    'baseUrl' | 'paths' | 'labels' | 'postProposalConfirmDialogData' | 'closeConfirmDialogData' | 'recordExpenseConfirmDialogData'
    | 'deleteExpenseConfirmDialogData' | 'removeEntryReceiptConfirmDialogData' | 'postEntryConfirmDialogData'
    | 'deleteFiscalYearConfirmDialogData' | 'deleteAssessmentConfirmDialogData' | 'undoFixedAssetDisposalConfirmDialogData'
    | 'undoFixedAssetValueChangeConfirmDialogData'
>> & {
    /**
     * The url of the bookkeeping routes of your api, like 'https://api.example.com/bookkeeping'.
     */
    baseUrl?: string,
    /**
     * The paths to change.
     */
    paths?: Partial<BookkeepingConfig['paths']>,
    /**
     * The labels to change, by the view that shows them.
     */
    labels?: BookkeepingLabelsChanges,
    /**
     * The texts of the question before posting a proposed entry to change.
     */
    postProposalConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before closing a fiscal year to change.
     */
    closeConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before recording an expense to change.
     */
    recordExpenseConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before deleting the draft of an expense to change.
     */
    deleteExpenseConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before removing a receipt from an entry to change.
     */
    removeEntryReceiptConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before deleting a notice of the tax office to change.
     */
    deleteAssessmentConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before posting an entry of the form to change.
     */
    postEntryConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before deleting a fiscal year to change.
     */
    deleteFiscalYearConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before undoing the disposal of a fixed asset to change.
     */
    undoFixedAssetDisposalConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before undoing a write-down or a write-up of a fixed asset to change.
     */
    undoFixedAssetValueChangeConfirmDialogData?: Partial<ConfirmDialogData>
};