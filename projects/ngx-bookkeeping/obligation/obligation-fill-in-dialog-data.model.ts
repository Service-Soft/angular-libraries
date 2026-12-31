import { BookkeepingObligationFillInModel } from 'zibri-contract';

/**
 * What the guide to filling in the forms of an obligation by hand shows, loaded before it opens.
 */
export type ObligationFillInDialogData = {
    /**
     * The guide, as the api answered it.
     */
    guide: BookkeepingObligationFillInModel
};