import { LinkAppearance } from './link-appearance.type';

/**
 * The values a link uses when its inputs are not set.
 */
export type LinkConfig = {
    /**
     * How the link looks.
     */
    appearance: LinkAppearance,
    /**
     * Whether a link to another site or one that opens in a new tab shows a small icon after its text.
     */
    externalIcon: boolean,
    /**
     * Read after the text of a link that opens in a new tab, so screen reader users know before they follow it.
     */
    newTabLabel: string
};