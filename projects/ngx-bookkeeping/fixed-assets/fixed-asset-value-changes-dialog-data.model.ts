import { FixedAsset } from './fixed-asset.entity';

/**
 * What the dialog of the write-downs and write-ups of a fixed asset shows.
 */
export type FixedAssetValueChangesDialogData = {
    /**
     * The asset.
     */
    asset: FixedAsset,
    /**
     * The format of the currency of the books, which the amounts show in.
     */
    format: Intl.NumberFormat,
    /**
     * Whether they can be undone.
     */
    canUndo: boolean
};