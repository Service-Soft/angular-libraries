import { HeadingLevel } from '@service-soft/ui/heading';

import { SectionAlign } from './section-align.type';
import { SectionBackground } from './section-background.type';
import { SectionSemanticHeading } from './section-semantic-heading.type';

/**
 * The values a section uses when its inputs are not set.
 */
export type SectionConfig = {
    /**
     * The level of its heading.
     */
    level: HeadingLevel,
    /**
     * Its background.
     */
    background: SectionBackground,
    /**
     * Where its heading stands.
     */
    align: SectionAlign,
    /**
     * Which text of its header is its heading.
     */
    semanticHeading: SectionSemanticHeading,
    /**
     * Whether it has less space above and below it.
     */
    compact: boolean,
    /**
     * Whether a line separates a section with an end from the next one.
     */
    endBorder: boolean,
    /**
     * Whether the next section casts a shadow onto a section with an end.
     */
    endShadow: boolean
};