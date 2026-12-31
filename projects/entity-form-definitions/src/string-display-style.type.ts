/**
 * How the field of a string shows: one line, several for a longer text, one line that suggests its options, or a select
 * of its options with 'dropdown'. A string with an enum is a select, or its members as one row of segments or as cards
 * to choose from with 'segmented' or 'cards', which need an enum.
 */
export type StringDisplayStyle = 'line' | 'textarea' | 'autocomplete' | 'dropdown' | 'segmented' | 'cards';