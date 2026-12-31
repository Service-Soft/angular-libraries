/**
 * The values of an input by the width of the screen, from the smallest up, like the classes of Tailwind:
 * `{ default: true, md: false }` is true on a phone and false from md (768px) on. Each applies from its breakpoint on,
 * until the next one that is set.
 */
export type ResponsiveValues<T> = {
    /**
     * The value below the first breakpoint that is set, like on a phone.
     */
    default: T,
    /**
     * The value from sm (640px) on.
     */
    sm?: T,
    /**
     * The value from md (768px) on.
     */
    md?: T,
    /**
     * The value from lg (1024px) on.
     */
    lg?: T,
    /**
     * The value from xl (1280px) on.
     */
    xl?: T,
    /**
     * The value from 2xl (1536px) on.
     */
    '2xl'?: T
};