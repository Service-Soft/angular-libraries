/**
 * How a row of the footer lays out its elements: in groups at the start, in the center and at the end, like a line with
 * the copyright and the legal links, or in columns of the same width in the order of the elements, like the practice,
 * its opening hours and its contact next to each other. Columns wrap below each other where they don't fit.
 */
export type NavRowLayout = 'groups' | 'columns';