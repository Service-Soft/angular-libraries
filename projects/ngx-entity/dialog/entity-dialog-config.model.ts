import { DialogSize } from '@service-soft/ui/dialog';

/**
 * How the dialogs that create and edit entities open, whether to ask before deleting an entity, and the texts of the
 * question. The texts of the dialogs that create and edit entities come from provideEntityFormConfig.
 */
export type EntityDialogConfig = {
    /**
     * How wide a dialog that creates or edits an entity gets at most, `'lg'` by default, so the fields of a row sit side
     * by side.
     */
    size: DialogSize,
    /**
     * Whether a dialog that creates or edits an entity takes the full height a modal dialog gets, whatever its form,
     * like one with tabs that should keep its size between them. False by default.
     */
    fullHeight: boolean,
    /**
     * The question before deleting an entity, unless it is asked with a title.
     */
    deleteTitle: string,
    /**
     * The text below that question.
     */
    deleteParagraphs: string[],
    /**
     * The button that deletes.
     */
    deleteLabel: string,
    /**
     * The button that keeps the entity.
     */
    keepLabel: string,
    /**
     * Whether deleting asks first. Set it to false where deleting is easy to undo, like in a list of drafts.
     */
    confirmDelete: boolean,
    /**
     * The label of a checkbox the user has to check before they can delete, like 'I know that its invoices are deleted
     * with it'. None by default.
     */
    deleteConfirmation: string | undefined
};