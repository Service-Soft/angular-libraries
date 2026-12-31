/**
 * How the tiles of a filter fill their row: `'wrap'` as wide as their labels, onto the next line where they don't fit,
 * or `'grid'` all of the same width, in as many columns as fit, which the tiles share.
 */
export type FilterTilesLayout = 'wrap' | 'grid';