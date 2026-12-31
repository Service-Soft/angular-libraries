import { ExpandableTextLines } from './expandable-text-lines.type';
import { ExpandableTextToggle } from './expandable-text-toggle.type';

/**
 * The values an expandable text uses when its inputs are not set.
 */
export type ExpandableTextConfig = {
    /**
     * How many lines show while it is closed.
     */
    lines: ExpandableTextLines,
    /**
     * The button that opens and closes it: a text below it, or a chevron at the end of its last line.
     */
    toggle: ExpandableTextToggle,
    /**
     * The text of the button that opens it.
     */
    moreLabel: string,
    /**
     * The text of the button that closes it again.
     */
    lessLabel: string
};