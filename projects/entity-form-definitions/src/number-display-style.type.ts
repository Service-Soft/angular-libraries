/**
 * How the field of a number shows: an input to type it, or a slider between min and max. A number with an enum, options
 * or loadOptions is a select, or its members as one row of segments or as cards to choose from with 'segmented' or
 * 'cards', which need an enum.
 */
export type NumberDisplayStyle = 'line' | 'slider' | 'segmented' | 'cards';