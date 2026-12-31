import { HeadingLevel } from './heading-level.type';

// html has no level below 6, so the sections of a heading of level 6 stay at 6.
const SUB_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

/**
 * Utilities for headings.
 */
export abstract class HeadingUtilities {
    /**
     * Resolves the level of the headings of the sections below a heading, one level deeper, at most 6.
     * @param level - The level of the heading above.
     * @returns The level of its sections, like 3 for a heading of level 2.
     */
    static resolveSubLevel(level: HeadingLevel): HeadingLevel {
        return SUB_LEVELS[level];
    }
}