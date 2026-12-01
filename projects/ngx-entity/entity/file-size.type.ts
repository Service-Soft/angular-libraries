/**
 * The size of a file like zibri writes it: a number and a unit, like '500kb' or '10mb'.
 */
export type FileSize = `${number}b` | `${number}kb` | `${number}mb` | `${number}gb`;