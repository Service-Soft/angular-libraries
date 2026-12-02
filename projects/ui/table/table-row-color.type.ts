/**
 * The color a row of a table is drawn on, like error for an invoice that is overdue. A tint of the color, never the only
 * cue: a cell of the row says what it means as well.
 */
export type TableRowColor = 'primary' | 'secondary' | 'success' | 'warning' | 'error';