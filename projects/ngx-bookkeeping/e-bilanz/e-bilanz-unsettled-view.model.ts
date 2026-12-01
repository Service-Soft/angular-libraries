/**
 * A transmission whose result is not known, as the warning about it names it.
 */
export type EBilanzUnsettledView = {
    /**
     * The id of the transmission.
     */
    id: string,
    /**
     * Which transmission it is, and when it started.
     */
    text: string,
    /**
     * What it failed with, one paragraph each, or none.
     */
    details: string[]
};
