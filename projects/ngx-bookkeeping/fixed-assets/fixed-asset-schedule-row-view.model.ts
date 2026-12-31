/**
 * A month of the depreciation schedule of a fixed asset, as its dialog shows it, formatted.
 */
export type FixedAssetScheduleRowView = {
    /**
     * The last day of the month, which its depreciation is posted on.
     */
    day: string,
    /**
     * The depreciation of the month.
     */
    amount: string,
    /**
     * What the value changes by beside, below 0 for a write-down, empty for a month without one.
     */
    valueChange: string,
    /**
     * What has been depreciated up to and with the month.
     */
    depreciated: string,
    /**
     * What the asset is still worth after the month.
     */
    bookValue: string
};