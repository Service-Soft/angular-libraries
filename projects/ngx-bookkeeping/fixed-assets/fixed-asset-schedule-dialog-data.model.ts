import { FixedAsset } from './fixed-asset.entity';

/**
 * What the dialog of the depreciation schedule of a fixed asset shows.
 */
export type FixedAssetScheduleDialogData = {
    /**
     * The asset.
     */
    asset: FixedAsset,
    /**
     * The format of the currency of the books, which the amounts show in.
     */
    format: Intl.NumberFormat
};